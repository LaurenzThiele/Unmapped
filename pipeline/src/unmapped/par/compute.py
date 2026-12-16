"""Par: the number of clues a strong player is expected to need for a district.

Par runs the simulated *expert* (``unmapped.sim.guessers``) on the district and takes
the clue count with the highest expected score. The district's difficulty enters as
an effective tier factor: its fame tier, softened for distinctive districts (clues
that point to one place) and sharpened for look-alike districts.
"""

from __future__ import annotations

import numpy as np
import pandas as pd

from unmapped.config import GameConfig
from unmapped.scoring import distance_fraction
from unmapped.sim.guessers import LOG_SIGMA, PROFILE_MEDIAN_KM, TIER_FACTOR

# Fixed standard-normal sample so par is deterministic.
_Z = np.random.default_rng(12345).normal(0.0, 1.0, 2000)


def difficulty_factor(tier: int, distinct_pct: float) -> float:
    """Multiplier on the expert's error: tier factor x (1.3 for look-alikes ... 0.75 for unique)."""
    return TIER_FACTOR[tier - 1] * (1.3 - 0.55 * float(np.clip(distinct_pct, 0, 1)))


def expected_by_clue(factor: float, radius_km: float, cfg: GameConfig) -> np.ndarray:
    med = np.array(PROFILE_MEDIAN_KM["expert"]) * factor
    out = np.empty(len(cfg.clue_caps))
    for k, (cap, m) in enumerate(zip(cfg.clue_caps, med, strict=True)):
        err = m * np.exp(LOG_SIGMA * _Z)
        d = np.maximum(0.0, err - radius_km * 0.5)
        out[k] = cap * np.mean([distance_fraction(float(x), cfg) for x in d[::4]])
    return out


def par_for(tier: int, distinct_pct: float, area_km2: float, cfg: GameConfig) -> int:
    radius = float(np.sqrt(area_km2 / np.pi))
    exp = expected_by_clue(difficulty_factor(tier, distinct_pct), radius, cfg)
    return int(np.argmax(exp)) + 1


def add_par(pool: pd.DataFrame, cfg: GameConfig) -> pd.Series:
    cache: dict[tuple[int, int, int], int] = {}
    out = []
    for t, dpc, a in zip(pool["tier"], pool["distinct"], pool["area_km2"], strict=True):
        key = (int(t), round(float(dpc) * 20), round(float(np.log10(max(a, 1))) * 4))
        if key not in cache:
            cache[key] = par_for(int(t), float(dpc), float(a), cfg)
        out.append(cache[key])
    return pd.Series(out, index=pool.index, dtype="int8")
