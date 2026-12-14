"""Orchestration of the pipeline steps behind the CLI."""

from __future__ import annotations

import json
import logging
from collections.abc import Callable
from concurrent.futures import ProcessPoolExecutor, as_completed
from typing import Any

import geopandas as gpd
import pandas as pd

from unmapped import paths
from unmapped.pool.build import POOL_PATH, districts

log = logging.getLogger(__name__)
SLICE_PATH = paths.INTERIM / "slice_uids.json"

_WORKER_DISTRICTS: gpd.GeoDataFrame | None = None


def load_pool() -> gpd.GeoDataFrame:
    return gpd.read_parquet(POOL_PATH)


def _init_worker() -> None:
    global _WORKER_DISTRICTS
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    _WORKER_DISTRICTS = districts()[["uid", "iso3", "geometry"]]


def _build_one(row: dict[str, Any], force: bool) -> dict[str, Any]:
    from unmapped.clues.build import build_district

    assert _WORKER_DISTRICTS is not None
    return build_district(pd.Series(row), _WORKER_DISTRICTS, force=force)


def build_clues(pool_rows: pd.DataFrame, workers: int = 6, force: bool = False) -> dict[str, Any]:
    """Render clue sets in parallel processes; failures are logged and returned."""
    results: dict[str, Any] = {}
    failures: dict[str, str] = {}
    rows = [r for _, r in pool_rows.iterrows()]
    with ProcessPoolExecutor(workers, initializer=_init_worker) as ex:
        futs = {
            ex.submit(_build_one, {str(k): v for k, v in r.items()}, force): str(r["uid"])
            for r in rows
        }
        for i, f in enumerate(as_completed(futs), start=1):
            uid = futs[f]
            try:
                results[uid] = f.result()
            except Exception as exc:
                failures[uid] = f"{type(exc).__name__}: {exc}"
                log.error("clues %s failed: %s", uid, exc)
            if i % 50 == 0:
                log.info("clues %d/%d done (%d failed)", i, len(rows), len(failures))
    return {"ok": results, "failed": failures}


def pick_slice(pool: pd.DataFrame, n: int, seed: int) -> pd.DataFrame:
    """A spread of test districts: every continent, all tiers, small and large."""
    conts = sorted(pool["continent"].dropna().unique())
    per = max(1, n // len(conts))
    picks = []
    for c in conts:
        sub = pool[pool["continent"] == c]
        picks.append(sub.sample(min(per, len(sub)), random_state=seed))
    out = pd.concat(picks)
    if len(out) < n:
        out = pd.concat([out, pool.drop(out.index).sample(n - len(out), random_state=seed)])
    return out.head(n)


def render_slice(n: int, seed: int) -> None:
    pool = load_pool()
    sl = pick_slice(pool, n, seed)
    SLICE_PATH.write_text(json.dumps(sl["uid"].tolist()))
    res = build_clues(sl)
    log.info("slice: %d ok, %d failed", len(res["ok"]), len(res["failed"]))
    from unmapped.clues.qa import contact_sheet

    contact_sheet(sl, paths.QA_DIR / "contact_sheet_slice.jpg")


def country_name_variants() -> set[str]:
    """Country names in every language column Natural Earth provides, plus geoBoundaries'."""
    import geopandas as gpd_

    from unmapped.boundaries.load import country_table

    ne = gpd_.read_file(
        paths.RAW / "naturalearth" / "ne_50m_admin_0_countries.geojson", ignore_geometry=True
    )
    cols = [
        c for c in ne.columns if c.startswith("NAME") or c in ("ADMIN", "FORMAL_EN", "SOVEREIGNT")
    ]
    names: set[str] = set()
    for c in cols:
        names.update(str(v) for v in ne[c].dropna() if isinstance(v, str))
    names.update(country_table()["country"].dropna().astype(str))
    return {n.strip() for n in names if len(n.strip()) >= 4}


def run_leakcheck(uids: list[str] | None = None) -> bool:
    from unmapped.clues.build import MANIFEST_DIR
    from unmapped.clues.leakcheck import run

    manifests = [json.loads(p.read_text()) for p in MANIFEST_DIR.glob("*.json")]
    if uids is not None:
        keep = set(uids)
        manifests = [m for m in manifests if m["uid"] in keep]
    names_assets = {m["assets"]["names"] for m in manifests}
    pool = load_pool()
    sub = pool[pool["uid"].isin({m["uid"] for m in manifests})]
    answer_names: set[str] = set()
    for col in ("name", "region", "country", "place"):
        answer_names.update(str(v) for v in sub[col].dropna())
    puzzle_files = sorted(paths.PUZZLES_OUT.glob("**/*.json"))
    rep = run(paths.CLUES_OUT, puzzle_files, names_assets, country_name_variants(), answer_names)
    lines = [
        "# Leak check",
        "",
        f"- assets checked: {rep.checked_assets}",
        f"- puzzle files checked: {rep.checked_puzzles}",
        f"- answer names searched: {len(answer_names)}",
        f"- result: {'PASS' if rep.ok else 'FAIL'} ({len(rep.problems)} problems)",
        "",
    ]
    lines += [f"- {p}" for p in rep.problems[:200]]
    (paths.QA_DIR / "leakcheck.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    for p in rep.problems[:30]:
        log.error("leak: %s", p)
    return rep.ok


SCHEDULE_PATH = paths.INTERIM / "schedule.parquet"
PRACTICE_PATH = paths.INTERIM / "practice.parquet"


def schedule_params() -> Any:
    from unmapped.config import pipeline_config
    from unmapped.schedule.build import ScheduleParams

    cfg = pipeline_config()
    return ScheduleParams(
        days=cfg.schedule.days,
        practice_size=cfg.schedule.practice_size,
        country_gap_days=cfg.schedule.country_gap_days,
        round_tiers={int(k): v for k, v in cfg.schedule.round_tiers.items()},
        seed=cfg.seed,
    )


def pool_with_par() -> pd.DataFrame:
    from unmapped.config import game_config
    from unmapped.par.compute import add_par

    pool = load_pool()
    pool["par"] = add_par(pool, game_config())
    bad_path = paths.INTERIM / "bad_clue_uids.json"
    bad = set(json.loads(bad_path.read_text())) if bad_path.exists() else set()
    pool["quality"] = (~pool["uid"].isin(bad)).astype(float)
    return pool


# Draw weight of an already-rendered, good district relative to an unrendered one.
RENDERED_PREFERENCE = 1000.0


def prefer_rendered(pool: pd.DataFrame, problems_of: Callable[[str], list[str]]) -> pd.DataFrame:
    """Weight the draw toward districts whose clue set is already rendered and strong enough.

    Without this, every re-schedule after an exclusion draws mostly unrendered districts,
    about a third of which turn out too thin, and the repair loop never settles. Rendered
    but weak districts are dropped; unrendered ones keep their weight.
    """
    pool = pool[pool["quality"] > 0].copy()
    problems = pool["uid"].map(problems_of)
    rendered_ok = problems.map(lambda p: not p)
    rendered_weak = problems.map(lambda p: bool(p) and p != ["missing"])
    pool.loc[rendered_ok, "quality"] = RENDERED_PREFERENCE
    return pool[~rendered_weak]


def make_schedule() -> tuple[pd.DataFrame, pd.DataFrame]:
    from unmapped.export.build import clue_problems, load_manifest
    from unmapped.schedule.build import build_schedule

    pool = prefer_rendered(pool_with_par(), lambda u: clue_problems(load_manifest(u)))
    days, practice = build_schedule(pool, schedule_params())
    days.to_parquet(SCHEDULE_PATH)
    practice.to_parquet(PRACTICE_PATH)
    log.info("schedule: %d day-rounds, %d practice districts", len(days), len(practice))
    return days, practice


def scheduled_uids() -> list[str]:
    """All district uids that need clue assets: 365 days x 5 rounds plus the practice pool."""
    days = pd.read_parquet(SCHEDULE_PATH)
    practice = pd.read_parquet(PRACTICE_PATH)
    return list(dict.fromkeys([*days["uid"].astype(str), *practice["uid"].astype(str)]))


def build_scheduled_clues(workers: int, force: bool = False) -> dict[str, Any]:
    """Phase 4: render clue sets for every scheduled and practice district."""
    pool = load_pool()
    uids = scheduled_uids()
    rows = pool[pool["uid"].isin(uids)]
    log.info("building clues for %d districts with %d workers", len(rows), workers)
    res = build_clues(rows, workers=workers, force=force)
    out = paths.QA_DIR / "clue_build_failures.json"
    out.write_text(json.dumps(res["failed"], indent=2, sort_keys=True) + "\n")
    return res


BAD_PATH = paths.INTERIM / "bad_clue_uids.json"


def find_bad_clues() -> dict[str, list[str]]:
    """Scheduled districts whose clue set failed or is too thin to be fair."""
    from unmapped.export.build import clue_problems, load_manifest

    bad = {}
    for uid in scheduled_uids():
        probs = clue_problems(load_manifest(uid))
        if probs:
            bad[uid] = probs
    return bad


def repair_schedule(workers: int, max_loops: int = 6) -> int:
    """Phase 4/5 loop: drop districts with weak clues, re-schedule, render the newcomers.

    Returns the number of districts excluded overall. Raises if the loop does not settle.
    """
    for loop in range(1, max_loops + 1):
        bad = find_bad_clues()
        if not bad:
            excluded = json.loads(BAD_PATH.read_text()) if BAD_PATH.exists() else {}
            log.info("repair: schedule settled after %d loop(s)", loop)
            return len(excluded)
        known: dict[str, list[str]] = json.loads(BAD_PATH.read_text()) if BAD_PATH.exists() else {}
        missing_only = {u for u, p in bad.items() if p == ["missing"]}
        # A missing clue set is only a defect once rendering was attempted and failed.
        failures_path = paths.QA_DIR / "clue_build_failures.json"
        failed = set(json.loads(failures_path.read_text())) if failures_path.exists() else set()
        to_render = missing_only - failed
        new_bad = {u: p for u, p in bad.items() if u not in to_render}
        known.update(new_bad)
        BAD_PATH.write_text(json.dumps(known, indent=1, sort_keys=True) + "\n")
        log.info(
            "repair loop %d: %d weak/failed excluded, %d to render",
            loop,
            len(new_bad),
            len(to_render),
        )
        if new_bad:
            make_schedule()
        build_scheduled_clues(workers)
    raise RuntimeError(f"schedule did not settle after {max_loops} repair loops")


def export_puzzles() -> dict[str, Any]:
    from unmapped.export.build import export_all, prune_unused_assets

    days = pd.read_parquet(SCHEDULE_PATH)
    practice = pd.read_parquet(PRACTICE_PATH)
    res = export_all(pool_with_par(), days, practice)
    removed = prune_unused_assets(scheduled_uids())
    log.info("export: pruned %d clue files no scheduled district uses", removed)
    return res
