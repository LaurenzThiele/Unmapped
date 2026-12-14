"""Read remote rasters for a frame and warp them into the frame's local projection."""

from __future__ import annotations

import logging
import math
from collections.abc import Callable

import numpy as np
import rasterio
from affine import Affine
from rasterio.enums import Resampling
from rasterio.warp import reproject
from rasterio.windows import Window, from_bounds

from unmapped.clues.frame import Frame
from unmapped.sources import remote_raster

log = logging.getLogger(__name__)


def _read_window(
    ds: rasterio.DatasetReader,
    w: float,
    s: float,
    e: float,
    n: float,
    target_res_deg: float,
    resampling: Resampling,
) -> tuple[np.ndarray, Affine] | None:
    """Read a lon/lat window, letting GDAL pick an overview close to the target resolution."""
    b = ds.bounds
    w2, e2 = max(w, b.left), min(e, b.right)
    s2, n2 = max(s, b.bottom), min(n, b.top)
    if w2 >= e2 or s2 >= n2:
        return None
    win = from_bounds(w2, s2, e2, n2, transform=ds.transform)
    win = Window(
        math.floor(win.col_off),
        math.floor(win.row_off),
        math.ceil(win.width) + 1,
        math.ceil(win.height) + 1,
    ).intersection(Window(0, 0, ds.width, ds.height))
    native = abs(ds.transform.a)
    factor = max(1.0, target_res_deg / native)
    out_w = max(2, round(win.width / factor))
    out_h = max(2, round(win.height / factor))
    arr = ds.read(1, window=win, out_shape=(out_h, out_w), resampling=resampling, masked=True)
    wt = ds.window_transform(win) * Affine.scale(win.width / out_w, win.height / out_h)
    scale = ds.scales[0] if ds.scales and ds.scales[0] else 1.0
    data = arr.astype("float32").filled(np.nan) * scale
    return data, wt


def read_lonlat(
    open_fn: Callable[[], object],
    bounds: tuple[float, float, float, float],
    target_res_deg: float,
    resampling: Resampling = Resampling.bilinear,
) -> tuple[np.ndarray, Affine] | None:
    """Read ``bounds`` (west may be < -180 or east > 180 near the antimeridian)."""
    w, s, e, n = bounds
    with open_fn() as ds:  # type: ignore[attr-defined]
        if e <= 180 and w >= -180:
            return _read_window(ds, w, s, e, n, target_res_deg, resampling)
        # Antimeridian: read the two halves and stitch them in unwrapped longitudes.
        if e > 180:
            a = _read_window(ds, w, s, 180, n, target_res_deg, resampling)
            b = _read_window(ds, -180, s, e - 360, n, target_res_deg, resampling)
        else:
            a = _read_window(ds, w + 360, s, 180, n, target_res_deg, resampling)
            b = _read_window(ds, -180, s, e, n, target_res_deg, resampling)
            if a is not None:
                a = (a[0], a[1] * Affine.translation(-360 / a[1].a, 0))
        parts = [p for p in (a, b) if p is not None]
        if not parts:
            return None
        if len(parts) == 1:
            return parts[0]
        # Both halves come from the same overview level, so pixel sizes match.
        (da, ta), (db, _) = parts
        h = min(da.shape[0], db.shape[0])
        return np.hstack([da[:h], db[:h]]), ta


def warp_to_frame(
    data: np.ndarray,
    src_transform: Affine,
    frame: Frame,
    resampling: Resampling = Resampling.bilinear,
    src_crs: str = "EPSG:4326",
) -> np.ndarray:
    out = np.full(frame.shape, np.nan, dtype="float32")
    reproject(
        source=data,
        destination=out,
        src_transform=src_transform,
        src_crs=src_crs,
        src_nodata=np.nan,
        dst_transform=frame.transform,
        dst_crs=frame.crs,
        dst_nodata=np.nan,
        resampling=resampling,
    )
    return out


def target_res_deg(frame: Frame, oversample: float = 1.5) -> float:
    """Source resolution (degrees) that roughly matches the frame's pixel size."""
    lat = abs(frame.lat0)
    m_per_deg = 111_320 * max(0.2, math.cos(math.radians(lat)))
    return frame.res_m / m_per_deg / oversample


def remote(url: str) -> Callable[[], object]:
    return lambda: remote_raster(url)
