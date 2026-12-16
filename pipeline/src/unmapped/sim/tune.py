"""Grid-search the scoring parameters against the simulated player profiles."""

from __future__ import annotations

import itertools
import json
from dataclasses import dataclass
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np

from unmapped.config import GameConfig
from unmapped.sim.guessers import District, play_day

# Target median day totals (of 1000) per profile.
TARGETS = {"beginner": 400.0, "naive": 560.0, "expert": 800.0}
RANDOM_MAX_MEDIAN = 120.0

CAP_CANDIDATES: dict[str, list[int]] = {
    "brief": [100, 90, 80, 65, 50, 35, 20],
    "gentle": [100, 92, 84, 74, 62, 48, 32],
    "steep": [100, 85, 70, 55, 40, 28, 15],
    "lenient": [100, 95, 89, 81, 71, 59, 45],
    "balanced": [100, 94, 87, 78, 67, 54, 40],
}
HALF_KM_CANDIDATES = [1000, 1500, 2000, 2250, 2500, 3000]
FULL_KM_CANDIDATES = [25]
POWER_CANDIDATES = [1.0, 1.5, 2.0, 2.5]
ROUND_TIERS = [(1,), (1, 2), (2, 3), (3, 4), (4, 5)]


@dataclass
class TuneResult:
    caps_name: str
    half_km: float
    full_km: float
    power: float
    medians: dict[str, float]
    p10_p90: dict[str, tuple[float, float]]
    mean_clues: dict[str, float]
    loss: float


def synthetic_days(rng: np.random.Generator, n_days: int) -> list[list[District]]:
    days = []
    for _ in range(n_days):
        day = []
        for tiers in ROUND_TIERS:
            area = float(np.exp(rng.normal(np.log(2500), 1.0)))
            day.append(
                District(
                    lat=float(rng.uniform(-50, 65)),
                    lon=float(rng.uniform(-180, 180)),
                    radius_km=float(np.sqrt(area / np.pi)),
                    tier=int(rng.choice(tiers)),
                )
            )
        days.append(day)
    return days


def evaluate(
    cfg: GameConfig, days: list[list[District]], seed: int
) -> tuple[dict[str, list[int]], dict[str, list[float]]]:
    rng = np.random.default_rng(seed)
    totals: dict[str, list[int]] = {}
    clues: dict[str, list[float]] = {}
    for profile in [*TARGETS, "random"]:
        totals[profile] = []
        clues[profile] = []
        for day in days:
            t, _, k = play_day(profile, day, cfg, rng)
            totals[profile].append(t)
            clues[profile].append(float(np.mean(k)))
    return totals, clues


def _loss(totals: dict[str, list[int]]) -> float:
    loss = sum((float(np.median(totals[p])) - t) ** 2 for p, t in TARGETS.items())
    rand = float(np.median(totals["random"]))
    loss += max(0.0, rand - RANDOM_MAX_MEDIAN) ** 2
    return loss


def grid_search(base: GameConfig, seed: int, n_days: int = 60) -> list[TuneResult]:
    rng = np.random.default_rng(seed)
    days = synthetic_days(rng, n_days)
    results = []
    for caps_name, caps in CAP_CANDIDATES.items():
        for half in HALF_KM_CANDIDATES:
            for full, power in itertools.product(FULL_KM_CANDIDATES, POWER_CANDIDATES):
                cfg = base.model_copy(
                    update={
                        "clue_caps": caps,
                        "distance": base.distance.model_copy(
                            update={"half_km": half, "full_km": full, "power": power}
                        ),
                    }
                )
                totals, clues = evaluate(cfg, days, seed)
                results.append(
                    TuneResult(
                        caps_name=caps_name,
                        half_km=half,
                        full_km=full,
                        power=power,
                        medians={p: float(np.median(v)) for p, v in totals.items()},
                        p10_p90={
                            p: (float(np.percentile(v, 10)), float(np.percentile(v, 90)))
                            for p, v in totals.items()
                        },
                        mean_clues={p: float(np.mean(v)) for p, v in clues.items()},
                        loss=_loss(totals),
                    )
                )
    results.sort(key=lambda r: r.loss)
    return results


def plot_distributions(cfg: GameConfig, seed: int, out: Path, n_days: int = 300) -> None:
    rng = np.random.default_rng(seed + 1)
    days = synthetic_days(rng, n_days)
    totals, _ = evaluate(cfg, days, seed + 1)
    fig, ax = plt.subplots(figsize=(8, 4.2), dpi=150)
    colors = {"random": "#9a9a9a", "beginner": "#e8a33d", "naive": "#4f8fba", "expert": "#2e6b4f"}
    bins = [float(b) for b in np.linspace(0, 1000, 41)]
    for p, v in totals.items():
        ax.hist(v, bins=bins, alpha=0.6, label=f"{p} (median {np.median(v):.0f})", color=colors[p])
    ax.set_xlabel("Day total (of 1000)")
    ax.set_ylabel("Simulated days")
    ax.set_title(
        f"Simulated day totals · half-score {cfg.distance.half_km:.0f} km · caps {cfg.clue_caps}"
    )
    ax.legend(frameon=False)
    ax.spines[["top", "right"]].set_visible(False)
    fig.tight_layout()
    out.parent.mkdir(parents=True, exist_ok=True)
    fig.savefig(out)
    plt.close(fig)


def write_report(results: list[TuneResult], out: Path) -> None:
    out.write_text(
        json.dumps([r.__dict__ for r in results[:15]], indent=1, default=float) + "\n",
        encoding="utf-8",
    )
