"""OpenStreetMap roads and place names from the Protomaps v4 PMTiles archive.

Tiles are fetched with HTTP range requests (directories cached in memory, tiles on
disk under ``data/cache/pmtiles``) and decoded from Mapbox Vector Tiles.
"""

from __future__ import annotations

import gzip
import logging
import math
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import Any

import mapbox_vector_tile
from pmtiles.reader import Reader
from shapely.geometry import LineString, MultiLineString, Point, shape
from shapely.geometry.base import BaseGeometry
from shapely.prepared import prep

from unmapped import paths
from unmapped.clues.frame import Frame
from unmapped.config import pipeline_config
from unmapped.sources import http_get

log = logging.getLogger(__name__)
TILE_CACHE = paths.CACHE / "pmtiles"
EXTENT = 4096
MAX_TILES = 36


@lru_cache(maxsize=8192)
def _range(offset: int, length: int) -> bytes:
    url = pipeline_config().source("protomaps")
    return http_get(url, headers={"Range": f"bytes={offset}-{offset + length - 1}"})


@lru_cache(maxsize=1)
def _reader() -> Reader:
    return Reader(_range)


def get_tile(z: int, x: int, y: int) -> dict[str, dict[str, object]]:
    path: Path = TILE_CACHE / str(z) / str(x) / f"{y}.mvt"
    if path.exists():
        raw = path.read_bytes()
    else:
        data = _reader().get(z, x, y)
        raw = gzip.decompress(data) if data else b""
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(raw)
    if not raw:
        return {}
    decoded = mapbox_vector_tile.decode(raw, default_options={"y_coord_down": True})
    assert isinstance(decoded, dict)
    return decoded


def _lonlat(z: int, x: int, y: int, px: float, py: float) -> tuple[float, float]:
    n = 2**z
    lon = (x + px / EXTENT) / n * 360.0 - 180.0
    lat = math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * (y + py / EXTENT) / n))))
    return lon, lat


def _tile_range(bounds: tuple[float, float, float, float], z: int) -> list[tuple[int, int]]:
    w, s, e, n = bounds
    s, n = max(s, -85.0), min(n, 85.0)

    def tx(lon: float) -> int:
        return math.floor((lon + 180.0) / 360.0 * 2**z)

    def ty(lat: float) -> int:
        r = math.radians(lat)
        return math.floor((1 - math.asinh(math.tan(r)) / math.pi) / 2 * 2**z)

    xs = range(tx(w), tx(e) + 1)
    ys = range(ty(n), ty(s) + 1)
    return [(x % 2**z, y) for x in xs for y in ys]


def choose_zoom(frame: Frame) -> int:
    circ = 40_075_016.7 * max(0.15, math.cos(math.radians(frame.lat0)))
    z = round(math.log2(circ * 3.5 / frame.side_m))
    z = max(6, min(13, z))
    while len(_tile_range(frame.lonlat_bounds(0), z)) > MAX_TILES and z > 6:
        z -= 1
    return z


@dataclass
class OsmData:
    roads: list[tuple[str, BaseGeometry]]  # (kind, geometry in frame metres)
    places: list[dict[str, object]]  # name, kind, rank, x, y (frame metres)
    zoom: int


def _to_geom(feat: dict[str, object], z: int, x: int, y: int) -> BaseGeometry:
    g = feat["geometry"]
    assert isinstance(g, dict)

    def conv(coords: object) -> object:
        if isinstance(coords, list | tuple) and coords and isinstance(coords[0], int | float):
            return _lonlat(z, x, y, float(coords[0]), float(coords[1]))
        assert isinstance(coords, list | tuple)
        return [conv(c) for c in coords]

    return shape({"type": g["type"], "coordinates": conv(g["coordinates"])})


def _features(tile: dict[str, dict[str, object]], layer: str) -> list[dict[str, Any]]:
    feats = tile.get(layer, {}).get("features", [])
    return feats if isinstance(feats, list) else []


def fetch_osm(frame: Frame) -> OsmData:
    z = choose_zoom(frame)
    bounds = frame.lonlat_bounds(0)
    roads: list[tuple[str, BaseGeometry]] = []
    places: dict[str, dict[str, object]] = {}
    district = prep(frame.geom_local.buffer(frame.res_m * 2))
    for x, y in _tile_range(bounds, z):
        tile = get_tile(z, x, y)
        for feat in _features(tile, "roads"):
            props = feat["properties"]
            kind = str(props.get("kind", "other"))
            if kind == "path" and z < 12:
                continue
            g = _to_geom(feat, z, x, y)
            if not isinstance(g, LineString | MultiLineString):
                continue
            gl = _project(frame, g)
            if district.intersects(gl):
                roads.append((kind, gl))
        for feat in _features(tile, "places"):
            props = feat["properties"]
            name = props.get("name")
            if not isinstance(name, str) or not name.strip():
                continue
            g = _to_geom(feat, z, x, y)
            if not isinstance(g, Point):
                continue
            gl = _project(frame, g)
            if not frame.geom_local.contains(gl):
                continue
            kind = str(props.get("kind", ""))
            if kind not in ("locality", "neighbourhood", "macrohood"):
                continue
            rank = float(props.get("population_rank", 0) or 0)
            minz = float(props.get("min_zoom", 15) or 15)
            score = rank * 2 - minz + (3 if kind == "locality" else 0)
            prev = places.get(name)
            if prev is None or float(prev["score"]) < score:  # type: ignore[arg-type]
                places[name] = {
                    "name": name.strip(),
                    "kind": kind,
                    "score": score,
                    "x": gl.x,
                    "y": gl.y,
                    "wikidata": props.get("wikidata"),
                    "name_en": props.get("name:en"),
                    "population": props.get("population"),
                }
    ranked = sorted(places.values(), key=lambda p: -float(p["score"]))  # type: ignore[arg-type]
    return OsmData(roads=roads, places=ranked, zoom=z)


def _project(frame: Frame, g: BaseGeometry) -> BaseGeometry:
    from shapely.ops import transform

    from unmapped.geo import unwrap

    ref = frame.lon0
    fwd = frame.project

    def f(x: object, y: object, zz: object = None) -> tuple[object, object]:
        import numpy as np

        xa = np.asarray(x, dtype="float64")
        xa = np.where(xa < ref - 180, xa + 360, xa)
        xa = np.where(xa > ref + 180, xa - 360, xa)
        return fwd(xa, np.asarray(y, dtype="float64"))

    return transform(f, unwrap(g) if g.geom_type != "Point" else g)
