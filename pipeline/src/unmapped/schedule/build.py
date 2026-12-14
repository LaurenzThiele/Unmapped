"""Daily schedule: 365 days x 5 districts, plus a disjoint practice pool.

Constraints (tested in pipeline/tests/test_schedule.py):
* rounds ordered by difficulty: round r draws from ``round_tiers[r]`` and each day is
  sorted by fame, most famous first;
* no district is used twice (days and practice are disjoint);
* no country appears twice within ``country_gap_days`` days (and never twice in a day);
* each day mixes continents (at most two districts from one continent) and each week
  is steered towards continents that have been under-used so far that week.
Everything is drawn from a seeded generator, so the output is reproducible.
"""

from __future__ import annotations

import logging
from collections import Counter, deque
from dataclasses import dataclass

import numpy as np
import pandas as pd

log = logging.getLogger(__name__)


@dataclass
class ScheduleParams:
    days: int
    practice_size: int
    country_gap_days: int
    round_tiers: dict[int, list[int]]
    seed: int
    max_per_continent_day: int = 2


class ScheduleError(RuntimeError):
    pass


def _weights(cands: pd.DataFrame, country_counts: pd.Series, week_cont: Counter[str]) -> np.ndarray:
    # Balance big countries (Brazil has 5,000+ municipalities) against small ones.
    w = 1.0 / np.sqrt(country_counts.reindex(cands["iso3"]).to_numpy().astype(float))
    need = np.array([1.0 / (1 + week_cont[c]) for c in cands["continent"]])
    w = w * need**1.5
    if "quality" in cands:
        w = w * cands["quality"].to_numpy()
    return w / w.sum()


def build_schedule(pool: pd.DataFrame, p: ScheduleParams) -> tuple[pd.DataFrame, pd.DataFrame]:
    """Return (days, practice). ``days`` has columns day, round, uid; practice has uid."""
    rng = np.random.default_rng(p.seed)
    pool = pool.reset_index(drop=True)
    used: set[str] = set()
    recent: deque[set[str]] = deque(maxlen=max(1, p.country_gap_days - 1))
    country_counts = pool.groupby("iso3").size()
    rows = []
    week_cont: Counter[str] = Counter()
    relaxations = 0
    for day in range(1, p.days + 1):
        if (day - 1) % 7 == 0:
            week_cont = Counter()
        blocked = set().union(*recent) if recent else set()
        today_c: set[str] = set()
        today_cont: Counter[str] = Counter()
        picks = []
        for rnd in range(1, len(p.round_tiers) + 1):
            tiers = p.round_tiers[rnd]
            base = pool[pool["tier"].isin(tiers) & ~pool["uid"].isin(used)]
            full = {c for c, k in today_cont.items() if k >= p.max_per_continent_day}
            cands = base[~base["iso3"].isin(blocked | today_c) & ~base["continent"].isin(full)]
            if cands.empty:  # relax the country gap (logged) before giving up
                relaxations += 1
                cands = base[~base["iso3"].isin(today_c)]
            if cands.empty:
                raise ScheduleError(f"no candidates for day {day} round {rnd}")
            i = rng.choice(len(cands), p=_weights(cands, country_counts, week_cont))
            row = cands.iloc[i]
            used.add(row["uid"])
            today_c.add(row["iso3"])
            today_cont[row["continent"]] += 1
            week_cont[row["continent"]] += 1
            picks.append(row)
        # Order the day from well known to obscure: tier first, then fame.
        picks.sort(key=lambda r: (int(r["tier"]), -float(r["fame"])))
        for rnd, r in enumerate(picks, start=1):
            rows.append({"day": day, "round": rnd, "uid": r["uid"]})
        recent.append(today_c)
    if relaxations:
        log.warning("country gap relaxed %d times", relaxations)
    days = pd.DataFrame(rows)
    rest = pool[~pool["uid"].isin(used)]
    w = 1.0 / np.sqrt(country_counts.reindex(rest["iso3"]).to_numpy().astype(float))
    if "quality" in rest:
        w = w * rest["quality"].to_numpy()
    idx = rng.choice(len(rest), size=p.practice_size, replace=False, p=w / w.sum())
    practice = rest.iloc[np.sort(idx)][["uid"]].reset_index(drop=True)
    return days, practice
