import json

from unmapped import paths
from unmapped.config import game_config, pipeline_config


def test_game_config_valid() -> None:
    cfg = game_config()
    assert cfg.max_total == 1000
    assert cfg.clue_caps[0] == 100
    assert len(cfg.clue_order) == len(set(cfg.clue_order))


def test_pipeline_config_valid() -> None:
    cfg = pipeline_config()
    assert cfg.pool.min_area_km2 < cfg.pool.max_area_km2
    assert set(cfg.schedule.round_tiers) == set(range(1, game_config().rounds + 1))


def test_web_game_config_in_sync() -> None:
    exported = json.loads((paths.WEB_GENERATED / "game-config.json").read_text())
    assert exported == game_config().model_dump(mode="json")
