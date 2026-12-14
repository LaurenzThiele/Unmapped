"""Orchestration of the pipeline steps behind the CLI."""

from __future__ import annotations

import json
import logging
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
