"""Build coarse *global* raster layers used for pool-wide features (zonal statistics).

Clue images use full-resolution reads per district (see ``unmapped.clues``); the
pool needs only coarse values for ~40,000 districts, so every source is read once
from its cloud-optimised overviews into a small GeoTIFF under ``data/interim``.
"""

from __future__ import annotations

import calendar
import logging
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
import rasterio
import xarray as xr
from affine import Affine
from rasterio.enums import Resampling
from rasterio.windows import from_bounds

from unmapped import paths
from unmapped.config import pipeline_config
from unmapped.sources import download, remote_raster

log = logging.getLogger(__name__)

GLOBAL_DIR = paths.INTERIM / "global"
LANDCOVER_RES = 1 / 30  # degrees (2 arc-minutes, ~3.7 km)
LANDCOVER_CLASSES = (10, 20, 30, 40, 50, 60, 70, 80, 90, 95, 100)
LANDCOVER_NAMES = {
    10: "tree",
    20: "shrub",
    30: "grass",
    40: "crop",
    50: "built",
    60: "bare",
    70: "snow",
    80: "water",
    90: "wetland",
    95: "mangrove",
    100: "moss",
}


def _write(path: Path, arr: np.ndarray, transform: Affine, nodata: float | None) -> Path:
    path.parent.mkdir(parents=True, exist_ok=True)
    count = 1 if arr.ndim == 2 else arr.shape[0]
    data = arr[None] if arr.ndim == 2 else arr
    with rasterio.open(
        path,
        "w",
        driver="GTiff",
        width=data.shape[2],
        height=data.shape[1],
        count=count,
        dtype=data.dtype,
        crs="EPSG:4326",
        transform=transform,
        nodata=nodata,
        compress="deflate",
        tiled=True,
    ) as dst:
        dst.write(data)
    return path


def _cckp_grid(da: xr.DataArray) -> tuple[np.ndarray, Affine]:
    """CCKP NetCDF (lat ascending, 0.25° cell centres) -> north-up array + transform."""
    lat = da["lat"].values
    lon = da["lon"].values
    arr = da.values
    if lat[0] < lat[-1]:
        arr = arr[..., ::-1, :]
        lat = lat[::-1]
    res = float(abs(lat[1] - lat[0]))
    transform = Affine(res, 0, float(lon[0]) - res / 2, 0, -res, float(lat[0]) + res / 2)
    return arr.astype("float32"), transform


def build_climate() -> tuple[Path, Path]:
    cfg = pipeline_config()
    out = []
    for var in ("tas", "pr"):
        nc = download(
            cfg.source("era5_climatology").format(var=var),
            paths.RAW / "cckp" / f"era5_{var}_1991-2020.nc",
        )
        ds = xr.open_dataset(nc)
        da = ds[f"climatology-{var}-monthly-mean"]
        arr, tr = _cckp_grid(da)
        out.append(_write(GLOBAL_DIR / f"era5_{var}.tif", arr, tr, None))
    return out[0], out[1]


def build_population() -> Path:
    cfg = pipeline_config()
    nc = download(cfg.source("gpw_population"), paths.RAW / "cckp" / "gpw_ssp245_2010-2100.nc")
    ds = xr.open_dataset(nc)
    da = ds["timeseries-popcount-annual-mean"].sel(time="2020").squeeze()
    arr, tr = _cckp_grid(da)
    arr = np.where(np.isfinite(arr) & (arr > 0), arr, 0).astype("float32")
    return _write(GLOBAL_DIR / "gpw_pop_2020.tif", arr, tr, None)


def light_urls() -> list[str]:
    cfg = pipeline_config()
    months = cfg.sources["night_lights_months"]
    assert isinstance(months, list)
    urls = []
    for ym in months:
        last = calendar.monthrange(int(ym[:4]), int(ym[4:]))[1]
        urls.append(cfg.source("night_lights").format(ym=ym, last=f"{last:02d}"))
    return urls


def build_lights(factor: int = 8) -> Path:
    """Median of monthly VIIRS composites, read from overviews (~3.7 km)."""
    stack = []
    tr = None
    for url in light_urls():
        with remote_raster(url) as ds:
            shape = (ds.height // factor, ds.width // factor)
            a = ds.read(1, out_shape=shape, resampling=Resampling.average).astype("float32")
            tr = ds.transform * Affine.scale(ds.width / shape[1], ds.height / shape[0])
            stack.append(np.where(np.isfinite(a), a, np.nan))
            log.info("lights %s", url.rsplit("/", 1)[-1])
    med = np.nanmedian(np.stack(stack), axis=0)
    med = np.where(np.isfinite(med), np.maximum(med, 0), 0).astype("float32")
    assert tr is not None
    return _write(GLOBAL_DIR / "viirs_median.tif", med, tr, None)


def build_dem(factor: int = 128) -> Path:
    """Global terrain from GEDTM30 overviews (~3.8 km), metres."""
    url = pipeline_config().source("gedtm30")
    with remote_raster(url) as ds:
        shape = (ds.height // factor, ds.width // factor)
        a = ds.read(1, out_shape=shape, resampling=Resampling.average, masked=True)
        tr = ds.transform * Affine.scale(ds.width / shape[1], ds.height / shape[0])
        scale = ds.scales[0] or 1.0
    arr = a.astype("float32").filled(np.nan) * scale
    return _write(GLOBAL_DIR / "dem_gedtm.tif", arr.astype("float32"), tr, float("nan"))


def _worldcover_tiles() -> list[str]:
    import json

    grid = download(
        "https://esa-worldcover.s3.amazonaws.com/v200/2021/esa_worldcover_grid.geojson",
        paths.RAW / "worldcover" / "esa_worldcover_grid.geojson",
    )
    data = json.loads(grid.read_text())
    return sorted(f["properties"]["ll_tile"] for f in data["features"])


def _tile_bounds(tile: str) -> tuple[float, float, float, float]:
    lat = int(tile[1:3]) * (1 if tile[0] == "N" else -1)
    lon = int(tile[4:7]) * (1 if tile[3] == "E" else -1)
    return lon, lat, lon + 3, lat + 3


def build_landcover(workers: int = 12) -> Path:
    """Global ESA WorldCover mosaic at 2 arc-minutes (mode of overview pixels)."""
    url_t = pipeline_config().source("worldcover")
    res = LANDCOVER_RES
    width, height = round(360 / res), round(180 / res)
    mosaic = np.zeros((height, width), dtype="uint8")
    tr = Affine(res, 0, -180, 0, -res, 90)
    n = round(3 / res)

    def fetch(tile: str) -> tuple[str, np.ndarray | None]:
        try:
            with remote_raster(url_t.format(tile=tile)) as ds:
                return tile, ds.read(1, out_shape=(n, n), resampling=Resampling.mode)
        except rasterio.errors.RasterioIOError as exc:
            log.warning("worldcover tile %s failed: %s", tile, exc)
            return tile, None

    tiles = _worldcover_tiles()
    with ThreadPoolExecutor(workers) as pool:
        for i, (tile, arr) in enumerate(pool.map(fetch, tiles)):
            if arr is None:
                continue
            w = from_bounds(*_tile_bounds(tile), transform=tr)
            r0, c0 = round(w.row_off), round(w.col_off)
            mosaic[r0 : r0 + n, c0 : c0 + n] = arr
            if i % 200 == 0:
                log.info("worldcover %d/%d", i, len(tiles))
    return _write(GLOBAL_DIR / "worldcover_2arcmin.tif", mosaic, tr, 0)


def build_all() -> None:
    GLOBAL_DIR.mkdir(parents=True, exist_ok=True)
    steps = {
        "era5_tas.tif": build_climate,
        "gpw_pop_2020.tif": build_population,
        "viirs_median.tif": build_lights,
        "dem_gedtm.tif": build_dem,
        "worldcover_2arcmin.tif": build_landcover,
    }
    for name, fn in steps.items():
        if (GLOBAL_DIR / name).exists():
            log.info("%s exists, skipping", name)
            continue
        log.info("building %s", name)
        fn()
