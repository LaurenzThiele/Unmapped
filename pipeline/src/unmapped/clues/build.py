"""Build the full clue set for one district and record a manifest."""

from __future__ import annotations

import hashlib
import json
import logging
import time
from functools import cache
from pathlib import Path
from typing import Any

import geopandas as gpd
import pandas as pd

from unmapped import paths
from unmapped.clues import osm, rasterclues
from unmapped.clues.climate import climate_svg
from unmapped.clues.frame import Frame
from unmapped.clues.render import save_webp
from unmapped.clues.roads import roads_image
from unmapped.clues.svgclues import names_svg, silhouette_svg
from unmapped.config import CLUE_TYPES, pipeline_config
from unmapped.features.zonal import MONTHS
from unmapped.geo import to_local

log = logging.getLogger(__name__)

MANIFEST_DIR = paths.INTERIM / "clues"
ASSET_SALT = "unmapped-v1"


@cache
def _country_names() -> frozenset[str]:
    from unmapped.pipeline_steps import country_name_variants

    return frozenset(country_name_variants())


def asset_name(uid: str, clue: str, ext: str) -> str:
    """Opaque, stable filename: says nothing about the district or the clue type."""
    h = hashlib.sha256(f"{ASSET_SALT}:{uid}:{clue}".encode()).hexdigest()[:20]
    return f"{h}.{ext}"


def _districts_in(
    gdf: gpd.GeoDataFrame, bounds: tuple[float, float, float, float]
) -> gpd.GeoDataFrame:
    from shapely.geometry import box

    w, s, e, n = bounds
    boxes = [box(max(w, -180), s, min(e, 180), n)]
    if w < -180:
        boxes.append(box(w + 360, s, 180, n))
    if e > 180:
        boxes.append(box(-180, s, e - 360, n))
    idx: set[int] = set()
    for b in boxes:
        idx.update(gdf.sindex.query(b, predicate="intersects").tolist())
    return gdf.iloc[sorted(idx)]


def _write_svg(svg: str, path: Path) -> int:
    path.parent.mkdir(parents=True, exist_ok=True)
    data = svg.encode("utf-8")
    path.write_bytes(data)
    return len(data)


def build_district(
    row: pd.Series,
    all_districts: gpd.GeoDataFrame,
    out_dir: Path | None = None,
    force: bool = False,
) -> dict[str, Any]:
    """Render all clues for one pool row. Returns (and caches) the manifest."""
    uid = str(row["uid"])
    manifest_path = MANIFEST_DIR / f"{uid}.json"
    if manifest_path.exists() and not force:
        cached: dict[str, Any] = json.loads(manifest_path.read_text())
        return cached
    out_dir = out_dir or paths.CLUES_OUT
    cfg = pipeline_config().clues
    size = cfg.image_px
    t0 = time.time()
    frame = Frame(float(row["lat"]), float(row["lon"]), size, row["geometry"])
    assets: dict[str, str] = {}
    sizes: dict[str, int] = {}
    stats: dict[str, Any] = {}

    tas = [float(row[f"tas_{m}"]) for m in MONTHS]
    pr = [float(row[f"pr_{m}"]) for m in MONTHS]
    name = asset_name(uid, "climate", "svg")
    sizes["climate"] = _write_svg(climate_svg(tas, pr, size), out_dir / name)
    assets["climate"] = name
    stats["climate"] = {"tas": [round(v, 1) for v in tas], "pr": [round(v) for v in pr]}

    img, shares = rasterclues.landcover(frame)
    name = asset_name(uid, "landcover", "webp")
    sizes["landcover"] = save_webp(img, out_dir / name, cfg.webp_quality)
    assets["landcover"] = name
    stats["landcover"] = shares

    img, tstats = rasterclues.terrain(frame)
    name = asset_name(uid, "terrain", "webp")
    sizes["terrain"] = save_webp(img, out_dir / name, cfg.webp_quality)
    assets["terrain"] = name
    stats["terrain"] = tstats

    img, lstats = rasterclues.lights(frame)
    name = asset_name(uid, "lights", "webp")
    sizes["lights"] = save_webp(img, out_dir / name, cfg.webp_quality)
    assets["lights"] = name
    stats["lights"] = lstats

    data = osm.fetch_osm(frame)
    img, nroads = roads_image(frame, data.roads)
    name = asset_name(uid, "roads", "webp")
    sizes["roads"] = save_webp(img, out_dir / name, cfg.webp_quality)
    assets["roads"] = name
    stats["roads"] = {"segments": nroads, "zoom": data.zoom}

    svg, placed = names_svg(frame, data.places, banned=_country_names())
    name = asset_name(uid, "names", "svg")
    sizes["names"] = _write_svg(svg, out_dir / name)
    assets["names"] = name
    stats["names"] = {
        "placed": placed,
        "places": [
            {k: p.get(k) for k in ("name", "name_en", "kind", "wikidata", "population")}
            for p in data.places[:8]
        ],
    }

    sil = Frame(float(row["lat"]), float(row["lon"]), size, row["geometry"], pad=3.2)
    # Every district intersecting the zoomed-out frame (touching neighbours, but also
    # islands across a strait), excluding the answer itself.
    neigh = _districts_in(all_districts, sil.lonlat_bounds(0.0))
    neigh = neigh[neigh["uid"] != uid]
    same = neigh["iso3"] == row["iso3"]
    svg = silhouette_svg(
        sil,
        sil.geom_local,
        [to_local(g, sil.lat0, sil.lon0) for g in neigh.geometry[same]],
        [to_local(g, sil.lat0, sil.lon0) for g in neigh.geometry[~same]],
    )
    name = asset_name(uid, "silhouette", "svg")
    sizes["silhouette"] = _write_svg(svg, out_dir / name)
    assets["silhouette"] = name

    manifest = {
        "uid": uid,
        "assets": {c: assets[c] for c in CLUE_TYPES},
        "bytes": sizes,
        "total_kb": round(sum(sizes.values()) / 1024, 1),
        "stats": stats,
        "seconds": round(time.time() - t0, 1),
    }
    MANIFEST_DIR.mkdir(parents=True, exist_ok=True)
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=1, default=str))
    log.info("clues %s: %.0f KB in %.0fs", uid, manifest["total_kb"], manifest["seconds"])
    return manifest
