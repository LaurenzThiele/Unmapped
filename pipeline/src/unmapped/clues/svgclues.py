"""Vector clues written as small, metadata-free SVG files: silhouette and place names."""

from __future__ import annotations

import math
import unicodedata
from collections.abc import Iterable

import numpy as np
import shapely
from shapely.geometry import MultiPolygon, Polygon, box
from shapely.geometry.base import BaseGeometry
from shapely.ops import unary_union

from unmapped.clues.frame import Frame
from unmapped.clues.leakcheck import country_names_in
from unmapped.clues.style import ACCENT, INK, INK_SOFT, PAPER

FONT = "'Noto Sans','Noto Sans CJK SC',system-ui,-apple-system,'Segoe UI',sans-serif"


def _hex(rgb: tuple[int, int, int]) -> str:
    return "#{:02x}{:02x}{:02x}".format(*rgb)


def _polys(g: BaseGeometry) -> list[Polygon]:
    if isinstance(g, Polygon):
        return [g]
    if isinstance(g, MultiPolygon):
        return list(g.geoms)
    return [p for p in getattr(g, "geoms", []) if isinstance(p, Polygon)]


def svg_path(
    frame: Frame, geom_local: BaseGeometry, tol_px: float = 0.6, min_area_px: float = 0.0
) -> str:
    """Geometry (frame metres) -> SVG path data in pixel space, clipped to the frame."""
    n = frame.size_px
    x0, y1 = frame.transform @ (0, 0)
    x1, y0 = frame.transform @ (n, n)
    clip = box(x0, y0, x1, y1).buffer(frame.res_m * 4)
    if not geom_local.is_valid:
        # projecting a neighbour into the local frame can create self-touching rings
        geom_local = shapely.make_valid(geom_local)
    g = geom_local.intersection(clip).simplify(frame.res_m * tol_px)
    parts = []
    for p in _polys(g):
        for ring in [p.exterior, *p.interiors]:
            if ring.envelope.area < min_area_px * frame.res_m**2:
                continue  # invisible speck: skip it to keep the file small
            xs, ys = ring.coords.xy
            col, row = frame.to_px(xs, ys)
            pts = [f"{c:.1f} {r:.1f}" for c, r in zip(col, row, strict=True)]
            if len(pts) >= 3:
                parts.append("M" + "L".join(pts) + "Z")
    return "".join(parts)


def _nice_length_km(side_km: float) -> float:
    target = side_km / 4
    exp = 10 ** math.floor(math.log10(target))
    for m in (5, 2, 1):
        if m * exp <= target:
            return m * exp
    return exp


def _scale_bar(frame: Frame) -> str:
    n = frame.size_px
    km = _nice_length_km(frame.side_m / 1000)
    px = km * 1000 / frame.res_m
    x, y = 24, n - 26
    label = f"{km:g} km"
    ink = _hex(INK)
    return (
        f'<g fill="{ink}" stroke="none">'
        f'<rect x="{x}" y="{y}" width="{px:.1f}" height="5" rx="1"/>'
        f'<text x="{x}" y="{y - 7}" font-family="{FONT}" font-size="15" '
        f'font-weight="600">{label}</text></g>'
    )


SEA = (214, 226, 228)
FOREIGN = (226, 221, 208)


def silhouette_svg(
    frame: Frame,
    district_local: BaseGeometry,
    same_country: Iterable[BaseGeometry],
    other_country: Iterable[BaseGeometry],
) -> str:
    """Answer district (filled) among its neighbours. Sea is tinted; districts of other
    countries get a different fill, so the national border is visible without any label."""

    same, other = list(same_country), list(other_country)
    body = svg_path(frame, district_local, tol_px=0.4)
    # Dense neighbourhoods (hundreds of small units) can bloat the SVG: coarsen the
    # neighbours step by step until the clue fits the size budget.
    for tol in SILHOUETTE_TOLERANCES:
        svg = _silhouette(frame, body, same, other, tol)
        if len(svg) <= SILHOUETTE_MAX_BYTES:
            return svg
    # Still too big: hundreds of tiny units. Keep national borders only (dissolve the
    # other countries' units), then, if needed, dissolve the home country's units too.
    other_d = [unary_union(other)] if other else []
    svg = _silhouette(frame, body, same, other_d, SILHOUETTE_TOLERANCES[-1])
    if len(svg) > SILHOUETTE_MAX_BYTES and same:
        svg = _silhouette(frame, body, [unary_union(same)], other_d, SILHOUETTE_TOLERANCES[-1])
    return svg


SILHOUETTE_TOLERANCES = (1.0, 1.6, 2.5, 4.0)
SILHOUETTE_MAX_BYTES = 60_000


def _silhouette(
    frame: Frame,
    body: str,
    same_country: list[BaseGeometry],
    other_country: list[BaseGeometry],
    tol: float,
) -> str:
    n = frame.size_px
    soft, ink, accent = _hex(INK_SOFT), _hex(INK), _hex(ACCENT)
    land = _hex(tuple(int(c * 0.95) for c in PAPER))  # type: ignore[arg-type]

    def group(geoms: Iterable[BaseGeometry]) -> str:
        paths = (svg_path(frame, g, tol, min_area_px=tol * 2) for g in geoms)
        return "".join(f'<path d="{d}"/>' for d in paths if d)

    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {n} {n}" width="{n}" height="{n}">'
        f'<rect width="{n}" height="{n}" fill="{_hex(SEA)}"/>'
        f'<g fill="{land}" stroke="{soft}" stroke-width="1" stroke-linejoin="round" '
        f'fill-rule="evenodd">{group(same_country)}</g>'
        f'<g fill="{_hex(FOREIGN)}" stroke="{ink}" stroke-width="1.4" stroke-linejoin="round" '
        f'stroke-dasharray="6 3" fill-rule="evenodd">{group(other_country)}</g>'
        f'<path d="{body}" fill="{accent}" fill-opacity="0.9" stroke="{ink}" '
        f'stroke-width="2" stroke-linejoin="round" fill-rule="evenodd"/>'
        f"{_scale_bar(frame)}</svg>"
    )


def _text_width(name: str, size: float) -> float:
    w = 0.0
    for ch in name:
        ea = unicodedata.east_asian_width(ch)
        w += size * (1.0 if ea in ("W", "F") else 0.58)
    return w


def _escape(s: str) -> str:
    return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


def names_svg(
    frame: Frame,
    places: list[dict[str, object]],
    max_labels: int = 6,
    banned: Iterable[str] = (),
) -> tuple[str, int]:
    """District outline with dots and local-script labels; returns (svg, labels placed).

    A place whose name contains a banned word (a country name in any language) is skipped,
    since a town called "Lebanon" or "Peru" would point at the wrong answer or the right one.
    """
    banned = list(banned)
    n = frame.size_px
    ink, soft = _hex(INK), _hex(INK_SOFT)
    paper = _hex(PAPER)
    outline = svg_path(frame, frame.geom_local, tol_px=0.5)
    boxes: list[tuple[float, float, float, float]] = []
    dots, labels = [], []
    placed = 0
    for i, p in enumerate(places):
        if placed >= max_labels:
            break
        name = str(p["name"])
        if len(name) > 32 or country_names_in(name, banned):
            continue
        pcol, prow = frame.to_px(np.asarray(p["x"]), np.asarray(p["y"]))
        cx, cy = float(pcol), float(prow)
        size = 25.0 if i == 0 else 20.0
        w = _text_width(name, size)
        h = size * 1.2
        options = [
            (cx, cy - 9, "a"),
            (cx, cy + h + 4, "b"),
            (cx + w / 2 + 8, cy + h / 3, "r"),
            (cx - w / 2 - 8, cy + h / 3, "l"),
        ]
        for tx, ty, _ in options:
            bx = (tx - w / 2, ty - h * 0.85, tx + w / 2, ty + h * 0.2)
            if bx[0] < 4 or bx[2] > n - 4 or bx[1] < 4 or bx[3] > n - 4:
                continue
            if any(
                not (bx[2] < b[0] or bx[0] > b[2] or bx[3] < b[1] or bx[1] > b[3]) for b in boxes
            ):
                continue
            boxes.append(bx)
            dots.append(f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="{4.5 if i == 0 else 3.5}"/>')
            weight = 700 if i == 0 else 500
            labels.append(
                f'<text x="{tx:.1f}" y="{ty:.1f}" font-size="{size:.0f}" font-weight="{weight}">'
                f"{_escape(name)}</text>"
            )
            placed += 1
            break
    svg = (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {n} {n}" width="{n}" height="{n}">'
        f'<path d="{outline}" fill="{paper}" stroke="{soft}" stroke-width="1.6" '
        f'stroke-dasharray="5 4" fill-rule="evenodd"/>'
        f'<g fill="{ink}">{"".join(dots)}</g>'
        f'<g fill="{ink}" font-family="{FONT}" text-anchor="middle" stroke="{paper}" '
        f'stroke-width="4" paint-order="stroke" stroke-linejoin="round">{"".join(labels)}</g>'
        "</svg>"
    )
    return svg, placed
