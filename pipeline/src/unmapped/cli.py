"""Command-line entry point: ``uv run unmapped --help``."""

from __future__ import annotations

import json
import logging

import typer

from unmapped import paths
from unmapped.config import game_config

app = typer.Typer(no_args_is_help=True, help="Unmapped data pipeline")


@app.callback()
def main(verbose: bool = typer.Option(True, help="Log progress")) -> None:
    """Unmapped data pipeline."""
    logging.basicConfig(
        level=logging.INFO if verbose else logging.WARNING,
        format="%(asctime)s %(levelname)s %(name)s: %(message)s",
        datefmt="%H:%M:%S",
    )


@app.command("globals")
def build_globals() -> None:
    """Phase 2: build coarse global raster layers (climate, population, lights, DEM, land cover)."""
    from unmapped.features.globals import build_all

    build_all()


@app.command("game-config")
def export_game_config() -> None:
    """Export config/game.yaml to web/src/generated/game-config.json."""
    paths.WEB_GENERATED.mkdir(parents=True, exist_ok=True)
    cfg = game_config()
    out = paths.WEB_GENERATED / "game-config.json"
    out.write_text(json.dumps(cfg.model_dump(mode="json"), indent=2) + "\n", encoding="utf-8")
    typer.echo(f"wrote {out.relative_to(paths.ROOT)}")


@app.command()
def districts() -> None:
    """Phase 2: load CGAZ districts (ADM2 + ADM1 fallback) and geometry metrics."""
    from unmapped.boundaries.load import fetch
    from unmapped.pool.build import districts as load

    fetch()
    gdf = load()
    typer.echo(f"{len(gdf)} districts, {gdf['iso3'].nunique()} countries")


@app.command()
def pool() -> None:
    """Phase 2: zonal features, neighbours, fame, playable filter and tiers -> pool.parquet."""
    from unmapped.pool.build import build_pool
    from unmapped.pool.distinct import add_distinctiveness
    from unmapped.pool.qa import pool_figures

    p = add_distinctiveness(build_pool())
    pool_figures(p)
    typer.echo(f"{len(p)} playable districts in {p['iso3'].nunique()} countries")


@app.command("clue-slice")
def clue_slice(n: int = 20, seed: int = 3) -> None:
    """Phase 3: render clue sets for ``n`` test districts spread over all continents."""
    from unmapped.pipeline_steps import render_slice

    render_slice(n, seed)


@app.command()
def clues(workers: int = 8, force: bool = False) -> None:
    """Phase 4: render clue sets for all scheduled and practice districts."""
    from unmapped.pipeline_steps import build_scheduled_clues

    res = build_scheduled_clues(workers, force)
    typer.echo(f"{len(res['ok'])} ok, {len(res['failed'])} failed")


@app.command()
def repair(workers: int = 8) -> None:
    """Phase 4/5: exclude districts with weak clues, re-schedule and render until stable."""
    from unmapped.pipeline_steps import repair_schedule

    n = repair_schedule(workers)
    typer.echo(f"schedule stable; {n} districts excluded for weak clues")


@app.command("export")
def export_cmd() -> None:
    """Phase 5: write encoded day/practice puzzle files and index.json for the web client."""
    from unmapped.pipeline_steps import export_puzzles

    res = export_puzzles()
    typer.echo(f"{res['days']} days, {res['practice_chunks']} practice chunks")


@app.command("all")
def run_all(workers: int = 8) -> None:
    """Run the whole pipeline end to end (downloads are cached; takes a few hours cold)."""
    from unmapped.boundaries.load import fetch
    from unmapped.export.basemap import extract_basemap
    from unmapped.features.globals import build_all
    from unmapped.pipeline_steps import (
        build_scheduled_clues,
        export_puzzles,
        make_schedule,
        repair_schedule,
        run_leakcheck,
    )
    from unmapped.pool.build import build_pool
    from unmapped.pool.distinct import add_distinctiveness
    from unmapped.pool.qa import pool_figures

    fetch()
    build_all()
    pool_figures(add_distinctiveness(build_pool()))
    make_schedule()
    build_scheduled_clues(workers)
    repair_schedule(workers)
    export_puzzles()
    extract_basemap(5)
    if not run_leakcheck():
        raise typer.Exit(1)


@app.command()
def basemap(max_zoom: int = 5) -> None:
    """Extract the low-zoom guessing-map basemap (PMTiles) into web/public/basemap/."""
    from unmapped.export.basemap import extract_basemap

    out = extract_basemap(max_zoom)
    typer.echo(f"wrote {out.relative_to(paths.ROOT)} ({out.stat().st_size / 1e6:.1f} MB)")


@app.command()
def leakcheck() -> None:
    """Scan clue assets and puzzle files for spoilers (exit code 1 on any problem)."""
    from unmapped.pipeline_steps import run_leakcheck

    ok = run_leakcheck()
    typer.echo("leak check: " + ("PASS" if ok else "FAIL (see docs/qa/leakcheck.md)"))
    if not ok:
        raise typer.Exit(1)


@app.command()
def schedule() -> None:
    """Phase 5: 365-day schedule + practice pool from the pool (seeded, reproducible)."""
    from unmapped.pipeline_steps import make_schedule

    days, practice = make_schedule()
    typer.echo(f"{days['day'].nunique()} days, {len(practice)} practice districts")


@app.command()
def playtest(seeds: int = 6) -> None:
    """Phase 8: simulated players over the real schedule -> docs/qa/playtest.md."""
    import pandas as pd

    from unmapped.config import game_config
    from unmapped.pipeline_steps import SCHEDULE_PATH, load_pool
    from unmapped.sim.playtest import run_playtest, write_report

    res = run_playtest(load_pool(), pd.read_parquet(SCHEDULE_PATH), game_config(), seeds)
    write_report(res)
    typer.echo(res.per_day.mean().round(0).to_string())
    typer.echo(f"{len(res.outliers)} outlier days")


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
