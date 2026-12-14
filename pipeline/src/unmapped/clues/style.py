"""Shared visual style for all clue images (palette, line weights, sizes)."""

from __future__ import annotations

import numpy as np

# "Case file" palette, shared with web/src/styles/tokens.css.
PAPER = (243, 239, 230)
INK = (31, 42, 46)
INK_SOFT = (90, 98, 100)
ACCENT = (200, 85, 61)  # stamp red
TEAL = (46, 107, 107)
NIGHT = (11, 16, 28)

OUTLINE_PX = 2.2  # district outline width at 480 px
OUTLINE_RGBA = (*INK, 230)

# ESA WorldCover classes -> muted, intuitive colours (consistent with the legend in the app).
LANDCOVER_RGB: dict[int, tuple[int, int, int]] = {
    10: (46, 110, 64),  # tree cover
    20: (150, 160, 80),  # shrubland
    30: (190, 200, 110),  # grassland
    40: (232, 196, 90),  # cropland
    50: (196, 64, 52),  # built-up
    60: (214, 196, 160),  # bare / sparse
    70: (240, 244, 248),  # snow and ice
    80: (62, 120, 178),  # permanent water
    90: (84, 160, 150),  # herbaceous wetland
    95: (30, 120, 100),  # mangroves
    100: (200, 210, 180),  # moss and lichen
}

# Hypsometric tint stops (metres -> RGB), absolute so that plateaus look high everywhere.
HYPSO_STOPS: list[tuple[float, tuple[int, int, int]]] = [
    (-100, (120, 150, 120)),
    (0, (128, 160, 112)),
    (200, (168, 186, 124)),
    (600, (214, 204, 146)),
    (1200, (200, 164, 112)),
    (2000, (166, 124, 92)),
    (3000, (150, 140, 134)),
    (4500, (226, 224, 222)),
    (6500, (255, 255, 255)),
]

# Night lights ramp (0..1 after log stretch).
LIGHTS_STOPS: list[tuple[float, tuple[int, int, int]]] = [
    (0.0, NIGHT),
    (0.18, (24, 36, 74)),
    (0.38, (122, 74, 48)),
    (0.6, (236, 150, 50)),
    (0.82, (255, 220, 120)),
    (1.0, (255, 252, 230)),
]

ROAD_STYLE: dict[str, tuple[float, tuple[int, int, int]]] = {
    "highway": (2.4, ACCENT),
    "major_road": (1.5, INK),
    "medium_road": (1.0, INK),
    "minor_road": (0.55, INK_SOFT),
    "other": (0.4, INK_SOFT),
    "path": (0.3, (150, 150, 140)),
    "rail": (0.8, TEAL),
}


def ramp(values: np.ndarray, stops: list[tuple[float, tuple[int, int, int]]]) -> np.ndarray:
    """Piecewise-linear colour ramp: (H, W) float -> (H, W, 3) uint8."""
    xs = np.array([s[0] for s in stops], dtype="float64")
    cols = np.array([s[1] for s in stops], dtype="float64")
    v = np.nan_to_num(values, nan=xs[0])
    out = np.stack([np.interp(v, xs, cols[:, i]) for i in range(3)], axis=-1)
    return out.clip(0, 255).astype("uint8")
