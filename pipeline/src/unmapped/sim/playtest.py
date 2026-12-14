"""Phase 8 bot playtest: simulated players over the real 365-day schedule.

Each district gets its real tier, size and distinctiveness (the same difficulty model as
par). Every day is played by the beginner, naive and expert bots with several seeds. The
report flags days whose expected total is far from the rest, and checks that rounds get
harder on average.
"""

from __future__ import annotations

import json
from dataclasses import dataclass
from typing import Any

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd

from unmapped import paths
from unmapped.config import GameConfig
from unmapped.par.compute import difficulty_factor
from unmapped.sim.guessers import District, play_day

PROFILES = ("beginner", "naive", "expert")


@dataclass
class PlaytestResult:
    per_day: pd.DataFrame  # day x profile mean totals
    per_round: pd.DataFrame  # round x profile mean base
    outliers: list[dict[str, Any]]


def districts_for_days(pool: pd.DataFrame, days: pd.DataFrame) -> dict[int, list[District]]:
    idx = pool.set_index("uid")
    out: dict[int, list[District]] = {}
    for day, grp in days.sort_values(["day", "round"]).groupby("day"):
        ds = []
        for uid in grp["uid"]:
            r = idx.loc[uid]
            ds.append(
                District(
                    lat=float(r["lat"]),
                    lon=float(r["lon"]),
                    radius_km=float(np.sqrt(float(r["area_km2"]) / np.pi)),
                    tier=int(r["tier"]),
                    difficulty=difficulty_factor(int(r["tier"]), float(r["distinct"])),
                )
            )
        out[int(str(day))] = ds
    return out


def run_playtest(
    pool: pd.DataFrame, days: pd.DataFrame, cfg: GameConfig, seeds: int = 6
) -> PlaytestResult:
    by_day = districts_for_days(pool, days)
    rows, round_rows = [], []
    for s in range(seeds):
        rng = np.random.default_rng(1000 + s)
        for day, ds in by_day.items():
            for prof in PROFILES:
                total, bases, clues = play_day(prof, ds, cfg, rng)
                rows.append({"day": day, "profile": prof, "total": total})
                for r, (b, k) in enumerate(zip(bases, clues, strict=True), start=1):
                    round_rows.append({"round": r, "profile": prof, "base": b, "clues": k})
    df = pd.DataFrame(rows)
    per_day = df.pivot_table(index="day", columns="profile", values="total", aggfunc="mean")
    rr = pd.DataFrame(round_rows)
    per_round = rr.pivot_table(index="round", columns="profile", values="base", aggfunc="mean")
    naive = per_day["naive"]
    med, iqr = naive.median(), naive.quantile(0.75) - naive.quantile(0.25)
    outliers = [
        {"day": int(str(d)), "naive_mean": round(float(v), 1)}
        for d, v in naive.items()
        if abs(v - med) > 3 * iqr
    ]
    return PlaytestResult(per_day=per_day, per_round=per_round, outliers=outliers)


def write_report(res: PlaytestResult) -> None:
    qa = paths.QA_DIR
    fig, ax = plt.subplots(figsize=(9, 3.6), dpi=130)
    for prof, col in zip(PROFILES, ("#c8553d", "#d9a92c", "#2e6b6b"), strict=True):
        ax.plot(res.per_day.index, res.per_day[prof], lw=1, color=col, label=prof)
    ax.set_xlabel("day")
    ax.set_ylabel("mean simulated total")
    ax.set_ylim(0, 1000)
    ax.legend(frameon=False, ncol=3)
    ax.set_title("Bot playtest over the real 365-day schedule")
    fig.tight_layout()
    fig.savefig(qa / "playtest_days.png")
    plt.close(fig)
    desc = res.per_day.describe().round(0)
    lines = [
        "# Bot playtest (Phase 8)",
        "",
        "Simulated players (see docs/GAME_DESIGN.md §6) over the real schedule; each district",
        "uses its tier, size and distinctiveness. Mean over 6 seeds per day.",
        "",
        "## Day totals",
        "",
        desc.to_markdown(),
        "",
        "## Mean base score per round (0-100)",
        "",
        res.per_round.round(1).to_markdown(),
        "",
        f"## Outlier days (naive mean more than 3 IQR from the median): {len(res.outliers)}",
        "",
    ]
    lines += [f"- day {o['day']}: naive mean {o['naive_mean']}" for o in res.outliers] or ["none"]
    lines += ["", "![playtest](playtest_days.png)", ""]
    (qa / "playtest.md").write_text("\n".join(lines), encoding="utf-8")
    (qa / "playtest.json").write_text(
        json.dumps(
            {
                "day_means": res.per_day.mean().round(1).to_dict(),
                "round_means": {k: v for k, v in res.per_round.round(1).to_dict().items()},
                "outliers": res.outliers,
            },
            indent=1,
        )
        + "\n"
    )
