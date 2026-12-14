"""Schedule constraints on a synthetic pool (fast, no data needed)."""

from __future__ import annotations

from collections import Counter

import numpy as np
import pandas as pd
import pytest

from unmapped.schedule.build import ScheduleError, ScheduleParams, build_schedule

CONTINENTS = ["Africa", "Asia", "Europe", "North America", "Oceania", "South America"]
ROUND_TIERS = {1: [1], 2: [1, 2], 3: [2, 3], 4: [3, 4], 5: [4, 5]}


def synthetic_pool(n_countries: int = 120, per_country: int = 60, seed: int = 0) -> pd.DataFrame:
    rng = np.random.default_rng(seed)
    rows = []
    for c in range(n_countries):
        cont = CONTINENTS[c % len(CONTINENTS)]
        size = per_country * (1 + (c % 4))  # unequal country sizes
        for k in range(size):
            fame = float(rng.random())
            rows.append(
                {
                    "uid": f"c{c:02d}d{k:04d}",
                    "iso3": f"C{c:02d}",
                    "continent": cont,
                    "fame": fame,
                    "tier": int(np.clip(5 - fame * 5, 1, 5)) if k % 7 else 1,
                }
            )
    return pd.DataFrame(rows)


def params(**kw: object) -> ScheduleParams:
    base: dict[str, object] = dict(
        days=120, practice_size=300, country_gap_days=14, round_tiers=ROUND_TIERS, seed=42
    )
    base.update(kw)
    return ScheduleParams(**base)  # type: ignore[arg-type]


@pytest.fixture(scope="module")
def built() -> tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame]:
    pool = synthetic_pool()
    days, practice = build_schedule(pool, params())
    return pool, days, practice


def test_shape(built: tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame]) -> None:
    _, days, practice = built
    assert len(days) == 120 * 5
    assert sorted(days["round"].unique()) == [1, 2, 3, 4, 5]
    assert len(practice) == 300


def test_no_reuse(built: tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame]) -> None:
    _, days, practice = built
    assert days["uid"].is_unique
    assert practice["uid"].is_unique
    assert not set(days["uid"]) & set(practice["uid"])


def test_rounds_follow_tier_ramp(built: tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame]) -> None:
    pool, days, _ = built
    m = days.merge(pool, on="uid")
    for _, g in m.groupby("day"):
        tiers = g.sort_values("round")["tier"].tolist()
        assert tiers == sorted(tiers)
    assert (m[m["round"] == 1]["tier"] == 1).all()
    means = m.groupby("round")["tier"].mean()
    assert means.is_monotonic_increasing


def test_country_gap(built: tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame]) -> None:
    pool, days, _ = built
    m = days.merge(pool, on="uid")
    last: dict[str, int] = {}
    for day, g in m.sort_values("day").groupby("day"):
        assert g["iso3"].is_unique, f"country repeated within day {day}"
        for c in g["iso3"]:
            if c in last:
                assert int(day) - last[c] >= 14, f"{c} repeated after {int(day) - last[c]} days"
            last[c] = int(day)


def test_continent_mix(built: tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame]) -> None:
    pool, days, _ = built
    m = days.merge(pool, on="uid")
    for _, g in m.groupby("day"):
        assert max(Counter(g["continent"]).values()) <= 2
    for _, g in m.groupby((m["day"] - 1) // 7):
        assert g["continent"].nunique() >= 5  # each week visits (almost) every continent


def test_reproducible() -> None:
    pool = synthetic_pool()
    a, pa = build_schedule(pool, params(days=30))
    b, pb = build_schedule(pool, params(days=30))
    pd.testing.assert_frame_equal(a, b)
    pd.testing.assert_frame_equal(pa, pb)
    c, _ = build_schedule(pool, params(days=30, seed=7))
    assert not a.equals(c)


def test_small_pool_relaxes_gap_but_keeps_continent_cap() -> None:
    pool = synthetic_pool(n_countries=36)  # 36 countries cannot fill a 14-day gap of 5/day
    days, _ = build_schedule(pool, params(days=40, practice_size=50))
    m = days.merge(pool, on="uid")
    for _, g in m.groupby("day"):
        assert g["iso3"].is_unique
        assert max(Counter(g["continent"]).values()) <= 2


def test_impossible_raises() -> None:
    pool = synthetic_pool(n_countries=6, per_country=2)
    with pytest.raises(ScheduleError):
        build_schedule(pool, params(days=60))


def test_extending_keeps_published_days() -> None:
    """Raising `days` must not change days that are already published."""
    pool = synthetic_pool()
    short, _ = build_schedule(pool, params(days=30))
    long, _ = build_schedule(pool, params(days=45))
    pd.testing.assert_frame_equal(short, long[long["day"] <= 30].reset_index(drop=True))
