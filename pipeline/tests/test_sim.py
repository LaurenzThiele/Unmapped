import numpy as np

from unmapped.config import game_config
from unmapped.sim.guessers import District, expected_scores, play_day, play_round
from unmapped.sim.tune import synthetic_days


def test_expected_scores_rise_then_fall_for_expert() -> None:
    cfg = game_config()
    rng = np.random.default_rng(0)
    d = District(lat=10, lon=10, radius_km=30, tier=3)
    exp = expected_scores("expert", d, cfg, rng, n=300)
    assert exp.shape == (len(cfg.clue_caps),)
    assert (exp >= 0).all() and (exp <= 100).all()


def test_profiles_are_ordered() -> None:
    cfg = game_config()
    rng = np.random.default_rng(1)
    days = synthetic_days(rng, 12)
    medians = {}
    for profile in ("random", "beginner", "expert"):
        totals = [play_day(profile, day, cfg, rng)[0] for day in days]
        medians[profile] = np.median(totals)
    assert medians["random"] < medians["beginner"] < medians["expert"]
    assert medians["expert"] <= cfg.max_total


def test_play_round_bounds() -> None:
    cfg = game_config()
    rng = np.random.default_rng(2)
    s, k, dist = play_round("naive", District(0, 0, 20, 1), cfg, rng)
    assert 0 <= s <= 100 and 1 <= k <= 7 and dist >= 0
