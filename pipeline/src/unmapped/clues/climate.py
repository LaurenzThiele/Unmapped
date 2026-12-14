"""Climate chart clue: 12 months of temperature (line) and precipitation (bars), as SVG."""

from __future__ import annotations

import math
from collections.abc import Sequence

from unmapped.clues.style import ACCENT, INK, INK_SOFT, PAPER, TEAL

FONT = "system-ui,-apple-system,'Segoe UI',Roboto,sans-serif"
MONTH_LETTERS = "JFMAMJJASOND"


def _hex(rgb: tuple[int, int, int]) -> str:
    return "#{:02x}{:02x}{:02x}".format(*rgb)


def _nice_step(span: float, target_ticks: int = 5) -> float:
    raw = span / target_ticks
    exp = 10 ** math.floor(math.log10(max(raw, 1e-9)))
    for m in (1, 2, 2.5, 5, 10):
        if m * exp >= raw:
            return m * exp
    return 10 * exp


def climate_svg(tas: Sequence[float], pr: Sequence[float], size: int = 480) -> str:
    """Render the chart. ``tas`` in °C, ``pr`` in mm per month, January first."""
    if len(tas) != 12 or len(pr) != 12:
        raise ValueError("need 12 monthly values")
    left, right, top, bottom = 56, 58, 40, 52
    w, h = size - left - right, size - top - bottom
    tmin = min(-5.0, math.floor(min(tas) / 5) * 5)
    tmax = max(25.0, math.ceil(max(tas) / 5) * 5)
    tstep = _nice_step(tmax - tmin, 6)
    tmin = math.floor(tmin / tstep) * tstep
    tmax = math.ceil(tmax / tstep) * tstep
    pmax = max(100.0, max(pr) * 1.1)
    pstep = _nice_step(pmax, 5)
    pmax = math.ceil(pmax / pstep) * pstep

    def ty(t: float) -> float:
        return top + h * (1 - (t - tmin) / (tmax - tmin))

    def py(p: float) -> float:
        return top + h * (1 - p / pmax)

    ink, soft, accent, teal = _hex(INK), _hex(INK_SOFT), _hex(ACCENT), _hex(TEAL)
    paper = _hex(PAPER)
    parts = [
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size} {size}" '
        f'width="{size}" height="{size}" font-family="{FONT}">',
        f'<rect width="{size}" height="{size}" rx="10" fill="{paper}"/>',
    ]
    # temperature grid + left axis labels
    t = tmin
    while t <= tmax + 1e-9:
        y = ty(t)
        dash = "" if abs(t) > 1e-9 else ' stroke-dasharray="none"'
        col = soft if abs(t) > 1e-9 else ink
        op = 0.25 if abs(t) > 1e-9 else 0.6
        parts.append(
            f'<line x1="{left}" x2="{left + w}" y1="{y:.1f}" y2="{y:.1f}" stroke="{col}" '
            f'stroke-opacity="{op}" stroke-width="1"{dash}/>'
        )
        parts.append(
            f'<text x="{left - 8}" y="{y + 5:.1f}" text-anchor="end" font-size="15" '
            f'fill="{accent}">{t:g}</text>'
        )
        t += tstep
    # right axis labels (precipitation)
    p = 0.0
    while p <= pmax + 1e-9:
        parts.append(
            f'<text x="{left + w + 8}" y="{py(p) + 5:.1f}" font-size="15" '
            f'fill="{teal}">{p:g}</text>'
        )
        p += pstep
    # bars
    bw = w / 12
    for i, v in enumerate(pr):
        x = left + i * bw + bw * 0.14
        y = py(max(0.0, v))
        parts.append(
            f'<rect x="{x:.1f}" y="{y:.1f}" width="{bw * 0.72:.1f}" height="{top + h - y:.1f}" '
            f'rx="2" fill="{teal}" fill-opacity="0.75"/>'
        )
    # temperature line
    pts = " ".join(f"{left + (i + 0.5) * bw:.1f},{ty(v):.1f}" for i, v in enumerate(tas))
    parts.append(
        f'<polyline points="{pts}" fill="none" stroke="{accent}" stroke-width="3.5" '
        f'stroke-linejoin="round" stroke-linecap="round"/>'
    )
    for i, v in enumerate(tas):
        parts.append(
            f'<circle cx="{left + (i + 0.5) * bw:.1f}" cy="{ty(v):.1f}" r="4" fill="{accent}" '
            f'stroke="{paper}" stroke-width="1.5"/>'
        )
    # month letters
    for i, m in enumerate(MONTH_LETTERS):
        parts.append(
            f'<text x="{left + (i + 0.5) * bw:.1f}" y="{top + h + 24}" text-anchor="middle" '
            f'font-size="16" font-weight="600" fill="{ink}">{m}</text>'
        )
    # axis titles and annual summary
    mean_t = sum(tas) / 12
    total_p = sum(pr)
    parts.append(
        f'<text x="{left - 8}" y="{top - 16}" text-anchor="end" font-size="15" font-weight="700" '
        f'fill="{accent}">°C</text>'
    )
    parts.append(
        f'<text x="{left + w + 8}" y="{top - 16}" font-size="15" font-weight="700" '
        f'fill="{teal}">mm</text>'
    )
    parts.append(
        f'<text x="{left + w / 2:.1f}" y="{top - 16}" text-anchor="middle" font-size="15" '
        f'fill="{ink}">Ø {mean_t:.1f} °C · Σ {total_p:,.0f} mm</text>'
    )
    parts.append("</svg>")
    return "".join(parts)
