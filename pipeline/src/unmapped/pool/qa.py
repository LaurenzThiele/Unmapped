"""QA figures and tables for the district pool (written to docs/qa/)."""

from __future__ import annotations

import geopandas as gpd
import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd

from unmapped import paths

EQUAL_EARTH = "+proj=eqearth +lon_0=0 +datum=WGS84 +units=m +no_defs"
TIER_COLORS = ["#1b4d3e", "#2e7d5b", "#e0a53a", "#c8553d", "#7a3b69"]


def _world() -> gpd.GeoSeries:
    ne = gpd.read_file(paths.RAW / "naturalearth" / "ne_50m_admin_0_countries.geojson")
    return ne.geometry.to_crs(EQUAL_EARTH)


def pool_figures(pool: pd.DataFrame) -> None:
    paths.QA_DIR.mkdir(parents=True, exist_ok=True)
    world = _world()
    pts = gpd.GeoSeries(gpd.points_from_xy(pool["lon"], pool["lat"]), crs="EPSG:4326").to_crs(
        EQUAL_EARTH
    )

    fig, ax = plt.subplots(figsize=(12, 6.2), dpi=150)
    world.plot(ax=ax, color="#eeeae0", edgecolor="#b9b3a3", linewidth=0.3)
    for t in range(5, 0, -1):
        m = (pool["tier"] == t).to_numpy()
        ax.scatter(
            pts.x[m],
            pts.y[m],
            s=1.2 if t > 2 else 3,
            color=TIER_COLORS[t - 1],
            label=f"tier {t} ({m.sum():,})",
            linewidths=0,
        )
    ax.set_axis_off()
    ax.set_title(f"Playable district pool · {len(pool):,} districts · Equal Earth projection")
    ax.legend(loc="lower left", markerscale=5, frameon=False, fontsize=8)
    fig.tight_layout()
    fig.savefig(paths.QA_DIR / "pool_map.png")
    plt.close(fig)

    fig, axes = plt.subplots(1, 3, figsize=(13, 3.6), dpi=150)
    axes[0].hist(np.log10(pool["area_km2"]), bins=40, color="#2e7d5b")
    axes[0].set_xlabel("log10 area (km²)")
    axes[1].hist(np.log10(pool["population"].clip(lower=1)), bins=40, color="#e0a53a")
    axes[1].set_xlabel("log10 population")
    cont = pool.groupby("continent").size().sort_values()
    axes[2].barh(cont.index, cont.values, color="#4f6d8f")
    axes[2].set_xlabel("districts")
    for a in axes:
        a.spines[["top", "right"]].set_visible(False)
    fig.suptitle("Pool distributions")
    fig.tight_layout()
    fig.savefig(paths.QA_DIR / "pool_distributions.png")
    plt.close(fig)

    summary = {
        "playable_districts": len(pool),
        "countries": int(pool["iso3"].nunique()),
        "adm1_fallback_districts": int((pool["level"] == 1).sum()),
        "by_tier": pool["tier"].value_counts().sort_index().to_dict(),
        "by_continent": pool.groupby("continent").size().to_dict(),
        "median_area_km2": float(pool["area_km2"].median()),
        "median_population": float(pool["population"].median()),
    }
    lines = ["# Pool summary", "", "| metric | value |", "|---|---|"]
    lines += [f"| {k} | {v} |" for k, v in summary.items()]
    top = pool.sort_values("fame", ascending=False).head(25)
    lines += [
        "",
        "## 25 most famous districts (tier 1 sample)",
        "",
        "| district | country | place | fame |",
        "|---|---|---|---|",
    ]
    for _, r in top.iterrows():
        place = r["place"] if isinstance(r["place"], str) else ""
        lines.append(f"| {r['name']} | {r['country']} | {place} | {r['fame']:.2f} |")
    (paths.QA_DIR / "pool_summary.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
