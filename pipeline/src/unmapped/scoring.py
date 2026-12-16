"""Scoring rules shared by the simulation, the bot playtest and the tests.

The web client implements the same formulas in ``web/src/game/scoring.ts``; the
test-suite checks both against a shared table of reference cases
(``pipeline/tests/data/scoring_cases.json``).
"""

from __future__ import annotations

import math

from unmapped.config import GameConfig

EARTH_RADIUS_KM = 6371.0088


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Great-circle distance in km on the mean-radius sphere."""
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = p2 - p1
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * EARTH_RADIUS_KM * math.asin(min(1.0, math.sqrt(a)))


def initial_bearing_deg(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Initial great-circle bearing from point 1 to point 2, degrees clockwise from north."""
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dl = math.radians(lon2 - lon1)
    x = math.sin(dl) * math.cos(p2)
    y = math.cos(p1) * math.sin(p2) - math.sin(p1) * math.cos(p2) * math.cos(dl)
    return (math.degrees(math.atan2(x, y)) + 360.0) % 360.0


def distance_fraction(distance_km: float, cfg: GameConfig) -> float:
    """Share of the round cap earned for a guess ``distance_km`` from the district edge."""
    d = max(0.0, distance_km - cfg.distance.full_km)
    return 2.0 ** (-((d / cfg.distance.half_km) ** cfg.distance.power))


def round_cap(clues_revealed: int, cfg: GameConfig) -> int:
    """Maximum base points after ``clues_revealed`` clues (1 = only the free first clue)."""
    if clues_revealed < 1 or clues_revealed > len(cfg.clue_caps):
        raise ValueError(f"clues_revealed must be in 1..{len(cfg.clue_caps)}")
    return cfg.clue_caps[clues_revealed - 1]


def round_score(distance_km: float, clues_revealed: int, cfg: GameConfig) -> int:
    """Base score 0-100 for one round (before the round multiplier)."""
    return round(round_cap(clues_revealed, cfg) * distance_fraction(distance_km, cfg))


def total_score(base_scores: list[int], cfg: GameConfig) -> int:
    if len(base_scores) != cfg.rounds:
        raise ValueError("one score per round expected")
    return sum(s * m for s, m in zip(base_scores, cfg.round_multipliers, strict=True))
