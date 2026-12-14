"""OSM clue code exercised with synthetic vector tiles (no network)."""

from __future__ import annotations

import math
from pathlib import Path

import mapbox_vector_tile
import numpy as np
import pytest
from shapely.geometry import box

from unmapped.clues import osm
from unmapped.clues.frame import Frame
from unmapped.clues.roads import roads_image

LON0, LAT0 = 11.0, 48.0
DISTRICT = box(10.8, 47.85, 11.2, 48.15)


def tile_px(lon: float, lat: float, z: int) -> tuple[int, int, int, int]:
    """Tile x, y and pixel position (extent 4096) of a lon/lat at zoom z."""
    n = 2**z
    fx = (lon + 180) / 360 * n
    fy = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
    x, y = int(fx), int(fy)
    return x, y, round((fx - x) * osm.EXTENT), round((fy - y) * osm.EXTENT)


@pytest.fixture
def frame() -> Frame:
    return Frame(LAT0, LON0, 240, DISTRICT)


def fake_tiles(z: int) -> dict[tuple[int, int], dict[str, dict[str, object]]]:
    tiles: dict[tuple[int, int], dict[str, dict[str, object]]] = {}

    def add(layer: str, lonlats: list[tuple[float, float]], props: dict[str, object]) -> None:
        pts = [tile_px(lo, la, z) for lo, la in lonlats]
        x, y = pts[0][0], pts[0][1]
        coords = [[p[2] + (p[0] - x) * osm.EXTENT, p[3] + (p[1] - y) * osm.EXTENT] for p in pts]
        geom = (
            {"type": "Point", "coordinates": coords[0]}
            if len(coords) == 1
            else {"type": "LineString", "coordinates": coords}
        )
        tiles.setdefault((x, y), {}).setdefault(layer, {"features": []})["features"].append(  # type: ignore[union-attr]
            {"geometry": geom, "properties": props}
        )

    add("roads", [(10.9, 48.0), (10.95, 48.01)], {"kind": "highway"})
    add("roads", [(11.05, 48.05), (11.06, 48.06)], {"kind": "minor_road"})
    add("roads", [(12.5, 48.0), (12.51, 48.0)], {"kind": "major_road"})  # outside
    add(
        "places",
        [(11.0, 48.0)],
        {"name": "Mitteldorf", "kind": "locality", "population_rank": 9, "min_zoom": 6},
    )
    add(
        "places",
        [(11.1, 48.1)],
        {"name": "Weiler", "kind": "neighbourhood", "population_rank": 2, "min_zoom": 12},
    )
    add("places", [(11.02, 48.02)], {"name": "Ignored", "kind": "region"})
    add("places", [(13.0, 48.0)], {"name": "Elsewhere", "kind": "locality"})
    return tiles


def test_fetch_osm_filters_and_ranks(frame: Frame, monkeypatch: pytest.MonkeyPatch) -> None:
    z = osm.choose_zoom(frame)
    assert 6 <= z <= 13
    tiles = fake_tiles(z)
    monkeypatch.setattr(osm, "get_tile", lambda zz, x, y: tiles.get((x, y), {}))
    data = osm.fetch_osm(frame)
    kinds = sorted(k for k, _ in data.roads)
    assert kinds == ["highway", "minor_road"]
    assert [p["name"] for p in data.places] == ["Mitteldorf", "Weiler"]
    img, n = roads_image(frame, data.roads)
    assert n == 2
    a = np.asarray(img)
    assert a.shape == (240, 240, 4)
    assert (a[:, :, 3] > 0).any()


def test_get_tile_reads_cache(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(osm, "TILE_CACHE", tmp_path)
    raw = mapbox_vector_tile.encode(
        [
            {
                "name": "places",
                "features": [{"geometry": "POINT(10 20)", "properties": {"name": "X"}}],
            }
        ]
    )
    p = tmp_path / "5" / "3" / "4.mvt"
    p.parent.mkdir(parents=True)
    p.write_bytes(raw)
    tile = osm.get_tile(5, 3, 4)
    assert tile["places"]["features"][0]["properties"]["name"] == "X"  # type: ignore[index]
    (tmp_path / "5" / "3" / "5.mvt").write_bytes(b"")
    assert osm.get_tile(5, 3, 5) == {}


def test_tile_range_wraps_longitude() -> None:
    tiles = osm._tile_range((179.5, -17.0, 180.5, -16.0), 8)
    assert {x for x, _ in tiles} <= set(range(2**8))
    assert len({x for x, _ in tiles}) == 2
