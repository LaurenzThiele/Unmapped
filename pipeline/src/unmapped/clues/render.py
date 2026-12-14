"""Compose clue images: masking, outlines, metadata-free WebP output."""

from __future__ import annotations

import io
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from shapely.geometry import MultiPolygon, Polygon
from shapely.geometry.base import BaseGeometry

from unmapped.clues.frame import Frame
from unmapped.clues.style import OUTLINE_PX, OUTLINE_RGBA

SS = 2  # supersampling for line drawing


def _rings(geom: BaseGeometry) -> list[np.ndarray]:
    polys: list[Polygon]
    if isinstance(geom, Polygon):
        polys = [geom]
    elif isinstance(geom, MultiPolygon):
        polys = list(geom.geoms)
    else:
        polys = [g for g in getattr(geom, "geoms", []) if isinstance(g, Polygon)]
    rings = []
    for p in polys:
        rings.append(np.asarray(p.exterior.coords))
        rings.extend(np.asarray(i.coords) for i in p.interiors)
    return rings


def draw_outline(
    img: Image.Image,
    frame: Frame,
    geom_local: BaseGeometry | None = None,
    width_px: float = OUTLINE_PX,
    rgba: tuple[int, int, int, int] = OUTLINE_RGBA,
) -> Image.Image:
    """Draw the district outline (supersampled for smooth lines)."""
    g = geom_local if geom_local is not None else frame.geom_local
    n = frame.size_px
    big = img.resize((n * SS, n * SS), Image.Resampling.BICUBIC)
    layer = Image.new("RGBA", big.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    for ring in _rings(g.simplify(frame.res_m * 0.5)):
        col, row = frame.to_px(ring[:, 0], ring[:, 1])
        pts = list(zip((col * SS).tolist(), (row * SS).tolist(), strict=True))
        if len(pts) >= 2:
            d.line(pts, fill=rgba, width=max(1, round(width_px * SS)), joint="curve")
    big = Image.alpha_composite(big, layer)
    return big.resize((n, n), Image.Resampling.LANCZOS)


def compose(rgb: np.ndarray, mask: np.ndarray) -> Image.Image:
    """RGB array + 0..1 coverage mask -> RGBA image (outside the district is transparent)."""
    alpha = (np.clip(mask, 0, 1) * 255).astype("uint8")
    return Image.fromarray(np.dstack([rgb.astype("uint8"), alpha]), "RGBA")


def save_webp(img: Image.Image, path: Path, quality: int) -> int:
    """Save without any metadata (no EXIF/XMP/ICC). Returns the file size in bytes."""
    path.parent.mkdir(parents=True, exist_ok=True)
    clean = img.copy()
    clean.info.clear()
    buf = io.BytesIO()
    clean.save(buf, "WEBP", quality=quality, method=6, exif=b"", icc_profile=None)
    data = buf.getvalue()
    path.write_bytes(data)
    return len(data)
