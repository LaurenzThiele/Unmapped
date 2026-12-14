"""Low-zoom basemap for the guessing map: a z0–5 extract of the Protomaps v4 PMTiles.

The remote archive is ~135 GB; the extract (≈1,365 tiles) is read with HTTP range
requests and re-packed into a single small PMTiles file served from GitHub Pages.
"""

from __future__ import annotations

import logging
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from pmtiles.tile import Compression, TileType, zxy_to_tileid
from pmtiles.writer import Writer

from unmapped import paths
from unmapped.clues.osm import _reader

log = logging.getLogger(__name__)

BASEMAP_PATH = paths.WEB_PUBLIC / "basemap" / "world.pmtiles"


def extract_basemap(max_zoom: int = 5, out: Path = BASEMAP_PATH) -> Path:
    reader = _reader()
    meta = reader.metadata()
    coords = [(z, x, y) for z in range(max_zoom + 1) for x in range(2**z) for y in range(2**z)]

    def fetch(c: tuple[int, int, int]) -> tuple[int, bytes | None]:
        z, x, y = c
        return zxy_to_tileid(z, x, y), reader.get(z, x, y)

    with ThreadPoolExecutor(16) as pool:
        tiles = sorted(pool.map(fetch, coords))
    out.parent.mkdir(parents=True, exist_ok=True)
    with out.open("wb") as fh:
        w = Writer(fh)
        for tid, data in tiles:
            if data:
                w.write_tile(tid, data)
        header = {
            "tile_type": TileType.MVT,
            "tile_compression": Compression.GZIP,
            "min_zoom": 0,
            "max_zoom": max_zoom,
            "min_lon_e7": -1800000000,
            "min_lat_e7": -850000000,
            "max_lon_e7": 1800000000,
            "max_lat_e7": 850000000,
            "center_zoom": 1,
            "center_lon_e7": 0,
            "center_lat_e7": 200000000,
        }
        metadata = {
            "name": "Unmapped basemap (Protomaps v4 extract)",
            "attribution": meta.get("attribution", "© OpenStreetMap contributors"),
            "vector_layers": meta.get("vector_layers", []),
        }
        w.finalize(header, metadata)
    log.info("basemap: %d tiles, %.1f MB", sum(1 for _, d in tiles if d), out.stat().st_size / 1e6)
    return out
