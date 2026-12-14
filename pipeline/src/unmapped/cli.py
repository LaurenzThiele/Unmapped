"""Command-line entry point: ``uv run unmapped --help``."""

from __future__ import annotations

import json

import typer

from unmapped import paths
from unmapped.config import game_config

app = typer.Typer(no_args_is_help=True, help="Unmapped data pipeline")


@app.callback()
def main() -> None:
    """Unmapped data pipeline."""


@app.command("game-config")
def export_game_config() -> None:
    """Export config/game.yaml to web/src/generated/game-config.json."""
    paths.WEB_GENERATED.mkdir(parents=True, exist_ok=True)
    cfg = game_config()
    out = paths.WEB_GENERATED / "game-config.json"
    out.write_text(json.dumps(cfg.model_dump(mode="json"), indent=2) + "\n", encoding="utf-8")
    typer.echo(f"wrote {out.relative_to(paths.ROOT)}")


@app.command("scoring-cases")
def export_scoring_cases() -> None:
    """Write reference scoring cases shared by the Python and TypeScript tests."""
    from unmapped.scoring import round_score

    cfg = game_config()
    cases = [
        {"distance_km": d, "clues": c, "score": round_score(d, c, cfg)}
        for d in (0, 10, 25, 26, 100, 333.3, 500, 1000, 2500, 5000, 12000, 20000)
        for c in range(1, len(cfg.clue_caps) + 1)
    ]
    out = paths.ROOT / "pipeline" / "tests" / "data" / "scoring_cases.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(cases, indent=1) + "\n", encoding="utf-8")
    typer.echo(f"wrote {len(cases)} cases to {out.relative_to(paths.ROOT)}")


@app.command()
def simulate(seed: int = 7, days: int = 60) -> None:
    """Phase 1: grid-search scoring parameters with simulated players."""
    from unmapped.sim.tune import grid_search, plot_distributions, write_report

    cfg = game_config()
    results = grid_search(cfg, seed, days)
    for r in results[:8]:
        med = ", ".join(f"{k} {v:.0f}" for k, v in r.medians.items())
        clu = ", ".join(f"{k} {v:.1f}" for k, v in r.mean_clues.items() if k != "random")
        typer.echo(
            f"{r.caps_name:7s} half={r.half_km:5.0f} p={r.power:3.1f} "
            f"loss={r.loss:8.0f} | {med} | clues: {clu}"
        )
    paths.QA_DIR.mkdir(parents=True, exist_ok=True)
    write_report(results, paths.QA_DIR / "simulation_grid.json")
    plot_distributions(cfg, seed, paths.QA_DIR / "simulation_totals.png")
    typer.echo("current config plotted to docs/qa/simulation_totals.png")


if __name__ == "__main__":
    app()
