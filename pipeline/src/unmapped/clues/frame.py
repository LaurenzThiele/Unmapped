"""A square, north-up local map frame in a Lambert azimuthal equal-area projection."""

from __future__ import annotations

from dataclasses import dataclass, field

import numpy as np
from affine import Affine
from pyproj import CRS, Transformer
from rasterio.features import rasterize
from shapely.geometry.base import BaseGeometry

from unmapped.geo import local_laea, to_local, unwrap

PAD = 1.12  # frame side relative to the district's larger bbox dimension


@dataclass
class Frame:
    """Pixel grid around one district. ``geom_local`` is in metres (LAEA)."""

    lat0: float
    lon0: float
    size_px: int
    geom_lonlat: BaseGeometry
    pad: float = PAD
    geom_local: BaseGeometry = field(init=False)
    crs: CRS = field(init=False)
    transform: Affine = field(init=False)
    side_m: float = field(init=False)

    def __post_init__(self) -> None:
        self.crs = local_laea(self.lat0, self.lon0)
        self.geom_local = to_local(self.geom_lonlat, self.lat0, self.lon0)
        minx, miny, maxx, maxy = self.geom_local.bounds
        side = max(maxx - minx, maxy - miny, 1000.0) * self.pad
        cx, cy = (minx + maxx) / 2, (miny + maxy) / 2
        self.side_m = side
        res = side / self.size_px
        self.transform = Affine(res, 0, cx - side / 2, 0, -res, cy + side / 2)

    @property
    def res_m(self) -> float:
        return float(self.transform.a)

    @property
    def shape(self) -> tuple[int, int]:
        return (self.size_px, self.size_px)

    def mask(self, supersample: int = 3) -> np.ndarray:
        """Anti-aliased district coverage (0..1) per pixel."""
        n = self.size_px * supersample
        t = self.transform * Affine.scale(1 / supersample)
        m = rasterize([(self.geom_local, 1)], out_shape=(n, n), transform=t, dtype="uint8")
        return m.reshape(self.size_px, supersample, self.size_px, supersample).mean(axis=(1, 3))

    def lonlat_bounds(self, margin: float = 0.02) -> tuple[float, float, float, float]:
        """Bounds of the frame in (possibly unwrapped, >180°) longitude/latitude."""
        inv = Transformer.from_crs(self.crs, "EPSG:4326", always_xy=True)
        x0, y1 = self.transform * (0, 0)
        x1, y0 = self.transform * (self.size_px, self.size_px)
        xs = np.concatenate([np.linspace(x0, x1, 50)] * 2 + [np.full(50, x0), np.full(50, x1)])
        ys = np.concatenate(
            [np.full(50, y0), np.full(50, y1), np.linspace(y0, y1, 50), np.linspace(y0, y1, 50)]
        )
        lon, lat = inv.transform(xs, ys)
        lon = np.asarray(lon)
        ref = unwrap(self.geom_lonlat).representative_point().x
        lon = np.where(lon < ref - 180, lon + 360, lon)
        lon = np.where(lon > ref + 180, lon - 360, lon)
        w, e = float(lon.min()), float(lon.max())
        s, n = float(np.min(lat)), float(np.max(lat))
        dx, dy = (e - w) * margin, (n - s) * margin
        return w - dx, max(-90.0, s - dy), e + dx, min(90.0, n + dy)

    def to_px(self, x_m: np.ndarray, y_m: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
        inv = ~self.transform
        col, row = inv * (np.asarray(x_m), np.asarray(y_m))
        return np.asarray(col), np.asarray(row)

    def project(self, lon: np.ndarray, lat: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
        fwd = Transformer.from_crs("EPSG:4326", self.crs, always_xy=True)
        x, y = fwd.transform(np.asarray(lon), np.asarray(lat))
        return np.asarray(x), np.asarray(y)
