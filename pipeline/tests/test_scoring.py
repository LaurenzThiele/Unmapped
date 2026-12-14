import json
import math
from pathlib import Path

import pytest

from unmapped.config import game_config
from unmapped.scoring import (
    distance_fraction,
    haversine_km,
    initial_bearing_deg,
    round_cap,
    round_score,
    total_score,
)

CASES = Path(__file__).parent / "data" / "scoring_cases.json"


def test_haversine_known_distance() -> None:
    # Paris -> London is about 344 km
    assert haversine_km(48.8566, 2.3522, 51.5074, -0.1278) == pytest.approx(343.5, abs=2)
    assert haversine_km(0, 179.5, 0, -179.5) == pytest.approx(111.2, abs=0.5)


def test_bearing_cardinal() -> None:
    assert initial_bearing_deg(0, 0, 10, 0) == pytest.approx(0)
    assert initial_bearing_deg(0, 0, 0, 10) == pytest.approx(90)
    assert initial_bearing_deg(0, 0, -10, 0) == pytest.approx(180)


def test_distance_fraction_shape() -> None:
    cfg = game_config()
    assert distance_fraction(0, cfg) == 1.0
    assert distance_fraction(cfg.distance.full_km, cfg) == 1.0
    half = cfg.distance.full_km + cfg.distance.half_km
    assert distance_fraction(half, cfg) == pytest.approx(0.5)
    assert distance_fraction(20000, cfg) < 0.001
    assert math.isfinite(distance_fraction(1e9, cfg))


def test_round_cap_bounds() -> None:
    cfg = game_config()
    assert round_cap(1, cfg) == 100
    with pytest.raises(ValueError):
        round_cap(0, cfg)
    with pytest.raises(ValueError):
        round_cap(len(cfg.clue_caps) + 1, cfg)


def test_total_score_max() -> None:
    cfg = game_config()
    assert total_score([100] * cfg.rounds, cfg) == 1000


def test_shared_reference_cases() -> None:
    cfg = game_config()
    for case in json.loads(CASES.read_text()):
        assert round_score(case["distance_km"], case["clues"], cfg) == case["score"], case
