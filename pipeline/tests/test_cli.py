"""CLI commands that need no network."""

from __future__ import annotations

import json

from typer.testing import CliRunner

from unmapped import paths
from unmapped.cli import app

runner = CliRunner()


def test_help_lists_pipeline_steps() -> None:
    res = runner.invoke(app, ["--help"])
    assert res.exit_code == 0
    for cmd in ("districts", "pool", "schedule", "clues", "repair", "export", "leakcheck", "all"):
        assert cmd in res.output


def test_game_config_and_scoring_cases_are_reproducible() -> None:
    cfg_path = paths.WEB_GENERATED / "game-config.json"
    cases_path = paths.ROOT / "pipeline" / "tests" / "data" / "scoring_cases.json"
    before = cfg_path.read_text(), cases_path.read_text()
    assert runner.invoke(app, ["game-config"]).exit_code == 0
    assert runner.invoke(app, ["scoring-cases"]).exit_code == 0
    # committed files are exactly what the commands generate
    assert (cfg_path.read_text(), cases_path.read_text()) == before
    assert json.loads(before[0])["rounds"] == 5
