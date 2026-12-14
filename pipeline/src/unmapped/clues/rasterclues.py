"""Raster clues: land-cover mosaic, terrain shading, night lights."""

from __future__ import annotations

import logging
import math
from concurrent.futures import ThreadPoolExecutor

import numpy as np
import requests
from PIL import Image
from rasterio.enums import Resampling

from unmapped.clues.frame import Frame
from unmapped.clues.rasters import read_lonlat, remote, target_res_deg, warp_to_frame
from unmapped.clues.render import compose, draw_outline
from unmapped.clues.style import HYPSO_STOPS, LANDCOVER_RGB, LIGHTS_STOPS, PAPER, ramp
from unmapped.config import pipeline_config
from unmapped.features.globals import light_urls
from unmapped.sources import session

log = logging.getLogger(__name__)

MOSAIC_CELLS = 60  # land-cover mosaic resolution (cells per side; divides the image size)
LIGHTS_REF = 60.0  # nW/cm²/sr mapped to the top of the colour ramp (log stretch)


def _tiles_3deg(bounds: tuple[float, float, float, float]) -> list[tuple[str, float]]:
    """WorldCover 3° tile names covering bounds, with the longitude shift for unwrapped frames."""
    w, s, e, n = bounds
    out = []
    for lat in range(math.floor(s / 3) * 3, math.ceil(n / 3) * 3, 3):
        for lon in range(math.floor(w / 3) * 3, math.ceil(e / 3) * 3, 3):
            wl = ((lon + 180) % 360) - 180
            name = f"{'N' if lat >= 0 else 'S'}{abs(lat):02d}{'E' if wl >= 0 else 'W'}{abs(wl):03d}"
            out.append((name, float(lon - wl)))
    return out


def _warp_tiles(
    frame: Frame,
    urls: list[tuple[str, float]],
    resampling: Resampling,
    res_deg: float,
) -> tuple[np.ndarray, int]:
    """Warp several lon/lat tiles into ``frame``; returns (array, number of tiles found)."""
    bounds = frame.lonlat_bounds()
    out = np.full(frame.shape, np.nan, dtype="float32")
    found = 0

    def one(item: tuple[str, float]) -> np.ndarray | None:
        url, shift = item
        b = (bounds[0] - shift, bounds[1], bounds[2] - shift, bounds[3])
        try:
            got = read_lonlat(remote(url), b, res_deg, resampling)
        except Exception as exc:  # missing tile (ocean) or transient error after retries
            if "404" in str(exc) or "not recognized" in str(exc) or "No such file" in str(exc):
                return None
            raise
        if got is None:
            return None
        data, tr = got
        if shift:
            from affine import Affine

            tr = Affine.translation(shift, 0) * tr
        return warp_to_frame(data, tr, frame, resampling)

    with ThreadPoolExecutor(6) as pool:
        for part in pool.map(one, urls):
            if part is None:
                continue
            found += 1
            fill = np.isnan(out) & ~np.isnan(part)
            out[fill] = part[fill]
    return out, found


def _url_exists(url: str) -> bool:
    try:
        r = session().head(url, timeout=30)
        return r.status_code == 200
    except requests.RequestException:
        return False


def landcover(frame: Frame) -> tuple[Image.Image, dict[str, float]]:
    """Mosaic of ESA WorldCover classes, MOSAIC_CELLS cells across."""
    url_t = pipeline_config().source("worldcover")
    coarse = Frame(frame.lat0, frame.lon0, MOSAIC_CELLS, frame.geom_lonlat)
    tiles = [(url_t.format(tile=t), shift) for t, shift in _tiles_3deg(coarse.lonlat_bounds())]
    tiles = [t for t in tiles if _url_exists(t[0])]
    classes, _ = _warp_tiles(coarse, tiles, Resampling.mode, target_res_deg(coarse, 4))
    cls = np.nan_to_num(classes, nan=0).astype("int32")
    cmask = coarse.mask() > 0.5
    rgb = np.zeros((*cls.shape, 3), dtype="uint8")
    rgb[:] = PAPER
    shares: dict[str, float] = {}
    total = max(1, int(cmask.sum()))
    for c, col in LANDCOVER_RGB.items():
        m = cls == c
        rgb[m] = col
        if (m & cmask).any():
            shares[str(c)] = round(float((m & cmask).sum()) / total, 3)
    # Upscale with a thin grout line between cells for the mosaic look; the alpha uses the
    # full-resolution district mask so tiles are cut cleanly at the outline.
    n = frame.size_px
    cell = n // MOSAIC_CELLS
    if cell * MOSAIC_CELLS != n:
        raise ValueError("image size must be a multiple of MOSAIC_CELLS")
    big = np.repeat(np.repeat(rgb, cell, axis=0), cell, axis=1)
    grout = (np.arange(n) % cell) == 0
    big[grout, :] = (big[grout, :] * 0.86).astype("uint8")
    big[:, grout] = (big[:, grout] * 0.86).astype("uint8")
    img = compose(big, frame.mask())
    return draw_outline(img, frame), shares


def _copernicus_tiles(bounds: tuple[float, float, float, float]) -> list[tuple[str, float]]:
    url_t = pipeline_config().source("copernicus_dem")
    w, s, e, n = bounds
    out = []
    for lat in range(math.floor(s), math.ceil(n)):
        for lon in range(math.floor(w), math.ceil(e)):
            wl = ((lon + 180) % 360) - 180
            name = (
                f"Copernicus_DSM_COG_30_{'N' if lat >= 0 else 'S'}{abs(lat):02d}_00_"
                f"{'E' if wl >= 0 else 'W'}{abs(wl):03d}_00_DEM"
            )
            out.append((url_t.format(name=name), float(lon - wl)))
    return out


def elevation(frame: Frame) -> tuple[np.ndarray, str]:
    """Elevation (m) on the frame grid. Copernicus GLO-90, GEDTM30 if tiles are missing."""
    bounds = frame.lonlat_bounds()
    tiles = _copernicus_tiles(bounds)
    if len(tiles) <= 64:
        exists = [t for t in tiles if _url_exists(t[0])]
        dem, found = _warp_tiles(frame, exists, Resampling.bilinear, target_res_deg(frame))
        mask = frame.mask() > 0
        if found and not np.isnan(dem[mask]).any():
            return np.nan_to_num(dem, nan=0.0), "copernicus"
        if found and np.isnan(dem[mask]).mean() < 0.002:
            return np.nan_to_num(dem, nan=0.0), "copernicus"
    url = pipeline_config().source("gedtm30")
    got = read_lonlat(remote(url), bounds, target_res_deg(frame), Resampling.bilinear)
    if got is None:
        raise RuntimeError("no DEM coverage")
    dem = warp_to_frame(got[0], got[1], frame)
    return np.nan_to_num(dem, nan=0.0), "gedtm30"


def hillshade(dem: np.ndarray, res_m: float) -> np.ndarray:
    """Multi-directional hillshade (0..1) with vertical exaggeration scaled to the frame size."""
    exag = float(np.clip(res_m / 40.0, 1.5, 10.0))
    gy, gx = np.gradient(dem * exag, res_m)
    slope = np.pi / 2 - np.arctan(np.hypot(gx, gy))
    aspect = np.arctan2(-gx, gy)
    shade = np.zeros_like(dem, dtype="float64")
    for az, w in ((315, 0.5), (270, 0.2), (0, 0.2), (225, 0.1)):
        azr = np.radians(az)
        alt = np.radians(45)
        shade += w * (
            np.sin(alt) * np.sin(slope) + np.cos(alt) * np.cos(slope) * np.cos(azr - aspect)
        )
    return np.clip(shade, 0, 1)


def terrain(frame: Frame) -> tuple[Image.Image, dict[str, float | str]]:
    dem, source = elevation(frame)
    shade = hillshade(dem, frame.res_m)
    tint = ramp(dem, HYPSO_STOPS).astype("float64")
    rgb = tint * (0.45 + 0.75 * shade[..., None])
    sea = dem <= 0.5
    rgb[sea] = (178, 202, 214)
    m = frame.mask()
    inside = dem[m > 0.5]
    stats: dict[str, float | str] = {
        "min_m": float(np.percentile(inside, 1)) if inside.size else 0.0,
        "max_m": float(np.percentile(inside, 99.5)) if inside.size else 0.0,
        "mean_m": float(inside.mean()) if inside.size else 0.0,
        "source": source,
    }
    img = compose(rgb.clip(0, 255), m)
    return draw_outline(img, frame), stats


def lights(frame: Frame) -> tuple[Image.Image, dict[str, float]]:
    """Per-pixel median of monthly VIIRS composites, log-stretched with a fixed scale."""
    bounds = frame.lonlat_bounds()
    res = target_res_deg(frame)

    def one(url: str) -> np.ndarray | None:
        got = read_lonlat(remote(url), bounds, res, Resampling.average)
        if got is None:
            return None
        return warp_to_frame(got[0], got[1], frame)

    with ThreadPoolExecutor(6) as pool:
        stack = [a for a in pool.map(one, light_urls()) if a is not None]
    if not stack:
        rad = np.zeros(frame.shape, dtype="float32")
    else:
        rad = np.nanmedian(np.stack(stack), axis=0)
    # Monthly composites have no background mask: remove the noise floor (higher near the
    # poles, where aurora and stray light remain) so that unlit land reads as black.
    floor = 0.6 + max(0.0, abs(frame.lat0) - 50.0) * 0.08
    rad = np.nan_to_num(np.maximum(rad - floor, 0), nan=0)
    v = np.log1p(rad) / math.log1p(LIGHTS_REF)
    rgb = ramp(np.clip(v, 0, 1), LIGHTS_STOPS)
    m = frame.mask()
    inside = rad[m > 0.5]
    stats = {
        "mean_rad": float(inside.mean()) if inside.size else 0.0,
        "lit_share": float((inside > 1.0).mean()) if inside.size else 0.0,
    }
    img = compose(rgb, m)
    return draw_outline(img, frame, rgba=(200, 200, 210, 200), width_px=1.6), stats
