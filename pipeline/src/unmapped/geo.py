"""Small geometry helpers: antimeridian-safe centroids, local projections, areas."""

from __future__ import annotations

import math
from collections.abc import Callable
from typing import Any

import numpy as np
import shapely
from pyproj import CRS, Transformer
from shapely.geometry.base import BaseGeometry

EQUAL_AREA = CRS.from_epsg(6933)  # WGS 84 / NSIDC EASE-Grid 2.0 Global (cylindrical equal-area)


def transform(fn: Callable[..., Any], geom: BaseGeometry) -> BaseGeometry:
    """Apply a vectorised ``fn(x, y) -> (x, y)`` to every coordinate of ``geom``."""
    return shapely.transform(geom, fn, interleaved=False)


def crosses_antimeridian(geom: BaseGeometry) -> bool:
    minx, _, maxx, _ = geom.bounds
    return maxx - minx > 180


def unwrap(geom: BaseGeometry) -> BaseGeometry:
    """Shift negative longitudes by +360 for geometries that straddle ±180°."""
    if not crosses_antimeridian(geom):
        return geom

    def _shift(x: np.ndarray, y: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
        x = np.asarray(x)
        return (np.where(x < 0, x + 360, x), y)

    return transform(_shift, geom)


def wrap_lon(lon: float) -> float:
    return ((lon + 180.0) % 360.0) - 180.0


def centroid_lonlat(geom: BaseGeometry) -> tuple[float, float]:
    """Area centroid computed in a local equal-area frame, robust to the antimeridian."""
    g = unwrap(geom)
    rp = g.representative_point()
    laea = local_laea(rp.y, rp.x)
    fwd = Transformer.from_crs("EPSG:4326", laea, always_xy=True).transform
    inv = Transformer.from_crs(laea, "EPSG:4326", always_xy=True).transform
    c = transform(fwd, g).centroid
    lon, lat = inv(c.x, c.y)
    return wrap_lon(lon), lat


def local_laea(lat: float, lon: float) -> CRS:
    """Lambert azimuthal equal-area projection centred on the given point."""
    return CRS.from_proj4(
        f"+proj=laea +lat_0={lat:.6f} +lon_0={lon:.6f} +x_0=0 +y_0=0 +ellps=WGS84 +units=m +no_defs"
    )


def to_local(geom: BaseGeometry, lat: float, lon: float) -> BaseGeometry:
    """Project a lon/lat geometry to the local LAEA frame (metres)."""
    fwd = Transformer.from_crs("EPSG:4326", local_laea(lat, lon), always_xy=True).transform
    return transform(fwd, unwrap(geom))


def area_km2(geom: BaseGeometry) -> float:
    fwd = Transformer.from_crs("EPSG:4326", EQUAL_AREA, always_xy=True).transform
    return float(transform(fwd, geom).area) / 1e6


def spread_ratio(geom: BaseGeometry, lat: float, lon: float) -> float:
    """Bounding-box area over shape area in the local frame (1 = filled box, large = scattered)."""
    g = to_local(geom, lat, lon)
    if g.area <= 0:
        return math.inf
    minx, miny, maxx, maxy = g.bounds
    return float((maxx - minx) * (maxy - miny) / g.area)


def make_valid(geom: BaseGeometry) -> BaseGeometry:
    g = shapely.make_valid(geom)
    if g.geom_type == "GeometryCollection":
        polys = [p for p in g.geoms if p.geom_type in ("Polygon", "MultiPolygon")]
        g = shapely.union_all(polys) if polys else g
    return g
