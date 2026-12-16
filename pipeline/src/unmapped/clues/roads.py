"""Road-network clue rendered from OSM vector tiles."""

from __future__ import annotations

import numpy as np
from PIL import Image, ImageDraw
from shapely.geometry import LineString, MultiLineString
from shapely.geometry.base import BaseGeometry

from unmapped.clues.frame import Frame
from unmapped.clues.render import draw_outline
from unmapped.clues.style import PAPER, ROAD_STYLE

SS = 3
DRAW_ORDER = ["path", "other", "minor_road", "rail", "medium_road", "major_road", "highway"]


def _lines(g: BaseGeometry) -> list[LineString]:
    if isinstance(g, LineString):
        return [g]
    if isinstance(g, MultiLineString):
        return list(g.geoms)
    return []


def roads_image(frame: Frame, roads: list[tuple[str, BaseGeometry]]) -> tuple[Image.Image, int]:
    n = frame.size_px
    big = Image.new("RGBA", (n * SS, n * SS), (*PAPER, 255))
    d = ImageDraw.Draw(big)
    # Line widths grow slightly for small frames (dense city grids) and shrink for big ones.
    k = float(np.clip(30_000 / frame.side_m, 0.6, 1.4)) ** 0.5
    count = 0
    by_kind: dict[str, list[BaseGeometry]] = {}
    for kind, g in roads:
        by_kind.setdefault(kind if kind in ROAD_STYLE else "other", []).append(g)
    for kind in DRAW_ORDER:
        width, col = ROAD_STYLE[kind]
        for g in by_kind.get(kind, []):
            for line in _lines(g.simplify(frame.res_m * 0.3)):
                xs, ys = line.coords.xy
                c, r = frame.to_px(xs, ys)
                pts = list(zip((c * SS).tolist(), (r * SS).tolist(), strict=True))
                if len(pts) >= 2:
                    d.line(
                        pts, fill=(*col, 255), width=max(1, round(width * k * SS)), joint="curve"
                    )
                    count += 1
    img = big.resize((n, n), Image.Resampling.LANCZOS)
    m = (frame.mask() * 255).astype("uint8")
    alpha = Image.fromarray(m, "L")
    img.putalpha(alpha)
    return draw_outline(img, frame), count
