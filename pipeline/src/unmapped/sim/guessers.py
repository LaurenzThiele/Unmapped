"""Simulated players used to tune scoring (Phase 1) and to playtest the schedule (Phase 8).

The model is deliberately simple and explicit:

* A player's guess lands at a random bearing from a point inside the district,
  at an *error distance* drawn from a log-normal distribution whose median depends
  on the player profile, on how many clues they have seen, and on the district's
  difficulty (tier, or the par value once it exists).
* A player decides how many clues to reveal by comparing the expected score of
  stopping after each clue (a rational player who knows their own accuracy), with
  a soft-max choice so that the decision is noisy, like a real person's.
* The "random" profile guesses a uniformly random point on land.

None of the numbers are measured on real players; they encode plausible accuracy
curves so that the scoring parameters can be compared, not absolute truths.
"""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np
from numpy.typing import NDArray

from unmapped.config import GameConfig
from unmapped.scoring import distance_fraction, haversine_km

# Median guess error (km) after revealing n clues, for a mid-difficulty district (tier 3).
PROFILE_MEDIAN_KM: dict[str, tuple[float, ...]] = {
    #               climate landcover terrain lights roads names silhouette
    "beginner": (5000, 4200, 3600, 3000, 2400, 1300, 800),
    "naive": (4000, 3200, 2600, 2000, 1500, 800, 450),
    "expert": (1800, 1300, 950, 650, 420, 140, 50),
}
# Multiplier on the median error by difficulty tier 1..5 (1 = famous).
TIER_FACTOR = (0.45, 0.7, 1.0, 1.3, 1.65)
LOG_SIGMA = 0.85  # spread of the log-normal error distribution
CHOICE_TEMPERATURE = 4.0  # soft-max temperature (points) for the stop decision


@dataclass(frozen=True)
class District:
    """Minimal district description used by the simulation."""

    lat: float
    lon: float
    radius_km: float
    tier: int
    # Optional override of the tier's error factor (e.g. tier x distinctiveness, see par).
    difficulty: float | None = None

    @property
    def factor(self) -> float:
        return self.difficulty if self.difficulty is not None else TIER_FACTOR[self.tier - 1]


def _error_samples(
    rng: np.random.Generator, median_km: float, size: int | tuple[int, ...]
) -> NDArray[np.float64]:
    return median_km * np.exp(rng.normal(0.0, LOG_SIGMA, size))


def _distance_to_edge(
    rng: np.random.Generator, err_km: NDArray[np.float64], radius_km: float
) -> NDArray[np.float64]:
    # The anchor point is uniformly distributed inside a disc of the district's size.
    anchor = radius_km * np.sqrt(rng.random(err_km.shape))
    return np.maximum(0.0, err_km - (radius_km - anchor) - radius_km * 0.5)


def expected_scores(
    profile: str, district: District, cfg: GameConfig, rng: np.random.Generator, n: int = 400
) -> NDArray[np.float64]:
    """Expected base score if the player stops after 1..7 clues."""
    medians = np.array(PROFILE_MEDIAN_KM[profile]) * district.factor
    out = np.empty(len(cfg.clue_caps))
    frac = np.vectorize(lambda d: distance_fraction(float(d), cfg))
    for k, (cap, med) in enumerate(zip(cfg.clue_caps, medians, strict=True)):
        d = _distance_to_edge(rng, _error_samples(rng, float(med), n), district.radius_km)
        out[k] = cap * float(np.mean(frac(d)))
    return out


def play_round(
    profile: str, district: District, cfg: GameConfig, rng: np.random.Generator
) -> tuple[int, int, float]:
    """Simulate one round. Returns (base score, clues revealed, error distance km)."""
    if profile == "random":
        # Uniform random point on the sphere, rejection-free: error ~ great-circle distance
        # from the district to a random point (land/sea ignored, slightly pessimistic).
        z = rng.uniform(-1, 1)
        lon = rng.uniform(-180, 180)
        lat = float(np.degrees(np.arcsin(z)))
        d = max(0.0, haversine_km(lat, lon, district.lat, district.lon) - district.radius_km)
        clues = 1
        return round(cfg.clue_caps[0] * distance_fraction(d, cfg)), clues, d
    exp = expected_scores(profile, district, cfg, rng, n=200)
    logits = (exp - exp.max()) / CHOICE_TEMPERATURE
    p = np.exp(logits) / np.exp(logits).sum()
    k = int(rng.choice(len(exp), p=p))
    medians = np.array(PROFILE_MEDIAN_KM[profile]) * district.factor
    err = _error_samples(rng, float(medians[k]), 1)
    d = float(_distance_to_edge(rng, err, district.radius_km)[0])
    cap = cfg.clue_caps[k]
    return round(cap * distance_fraction(d, cfg)), k + 1, d


def play_day(
    profile: str, districts: list[District], cfg: GameConfig, rng: np.random.Generator
) -> tuple[int, list[int], list[int]]:
    """Simulate a full day. Returns (total score, base scores, clues per round)."""
    bases: list[int] = []
    clues: list[int] = []
    for d in districts:
        s, k, _ = play_round(profile, d, cfg, rng)
        bases.append(s)
        clues.append(k)
    total = sum(b * m for b, m in zip(bases, cfg.round_multipliers, strict=True))
    return total, bases, clues
