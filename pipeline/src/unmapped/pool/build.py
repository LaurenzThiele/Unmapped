"""Build the district pool: geometry metrics, zonal features, neighbours, fame and tiers."""

from __future__ import annotations

import logging

import geopandas as gpd
import numpy as np
import pandas as pd
import shapely

from unmapped import paths
from unmapped.boundaries.load import country_table, load_districts
from unmapped.config import pipeline_config
from unmapped.features.zonal import zonal_features
from unmapped.geo import EQUAL_AREA, centroid_lonlat, crosses_antimeridian
from unmapped.pool.fame import assign_tiers, best_places, fame_score

log = logging.getLogger(__name__)

DISTRICTS_PATH = paths.INTERIM / "districts.parquet"
FEATURES_PATH = paths.INTERIM / "district_features.parquet"
POOL_PATH = paths.INTERIM / "pool.parquet"
MAX_SPREAD = 40.0


def districts() -> gpd.GeoDataFrame:
    """Load (and cache) all districts with geometry metrics."""
    if DISTRICTS_PATH.exists():
        return gpd.read_parquet(DISTRICTS_PATH)
    gdf, coverage = load_districts()
    paths.QA_DIR.mkdir(parents=True, exist_ok=True)
    coverage.to_csv(paths.QA_DIR / "coverage.csv", index=False)

    log.info("geometry metrics for %d districts", len(gdf))
    ea = gdf.geometry.to_crs(EQUAL_AREA)
    gdf["area_km2"] = ea.area / 1e6
    b = ea.bounds
    # bbox/area ratio is invariant under the axis-aligned stretch of a cylindrical
    # equal-area projection, so EPSG:6933 is fine for this compactness measure.
    gdf["spread"] = ((b.maxx - b.minx) * (b.maxy - b.miny)) / ea.area.replace(0, np.nan)
    cen = ea.centroid.to_crs("EPSG:4326")
    gdf["lon"], gdf["lat"] = cen.x, cen.y
    am = gdf.geometry.apply(crosses_antimeridian)
    for i in gdf.index[am]:
        lon, lat = centroid_lonlat(gdf.at[i, "geometry"])
        gdf.loc[i, ["lon", "lat"]] = [lon, lat]
    gdf["antimeridian"] = am
    gdf.to_parquet(DISTRICTS_PATH)
    return gdf


def neighbours(gdf: gpd.GeoDataFrame) -> pd.Series:
    """uid -> list of uids sharing a border (any country)."""
    geoms = gdf.geometry.values
    tree = shapely.STRtree(geoms)
    left, right = tree.query(geoms, predicate="intersects")
    mask = left != right
    pairs = pd.DataFrame({"a": gdf["uid"].values[left[mask]], "b": gdf["uid"].values[right[mask]]})
    return (
        pairs.groupby("a")["b"]
        .apply(list)
        .reindex(gdf["uid"])
        .apply(lambda v: v if isinstance(v, list) else [])
    )


def build_pool() -> gpd.GeoDataFrame:
    cfg = pipeline_config().pool
    gdf = districts()
    if FEATURES_PATH.exists():
        feats = pd.read_parquet(FEATURES_PATH)
    else:
        feats = zonal_features(gdf)
        feats.to_parquet(FEATURES_PATH)
    df = gdf.merge(feats, left_on="uid", right_index=True, how="left")
    df = df.merge(country_table(), on="iso3", how="left")
    df = df.merge(best_places(gdf), left_on="uid", right_index=True, how="left")
    df["neighbours"] = neighbours(gdf).values
    df["n_neighbours"] = df["neighbours"].apply(len)

    ok = (
        df["area_km2"].between(cfg.min_area_km2, cfg.max_area_km2)
        & (df["population"] >= cfg.min_population)
        & (df["spread"] <= MAX_SPREAD)
        & df["tas_jan"].notna()
        & df["elev_mean"].notna()
        & (df["name"].str.len() > 0)
        & df["continent"].notna()
        & ~df["shape_id"].isin(list(cfg.exclude_shape_ids))
    )
    reasons = pd.DataFrame(
        {
            "too_small": df["area_km2"] < cfg.min_area_km2,
            "too_large": df["area_km2"] > cfg.max_area_km2,
            "low_population": df["population"] < cfg.min_population,
            "scattered": df["spread"] > MAX_SPREAD,
            "no_climate": df["tas_jan"].isna(),
            "no_terrain": df["elev_mean"].isna(),
            "source_error": df["shape_id"].isin(list(cfg.exclude_shape_ids)),
        }
    )
    reasons.sum().to_csv(paths.QA_DIR / "pool_filter_reasons.csv", header=["districts"])
    df["playable"] = ok
    pool = df[ok].copy()
    pool["fame"] = fame_score(pool)
    pool["tier"] = assign_tiers(pool["fame"])
    log.info("pool: %d playable of %d districts", len(pool), len(df))
    gpd.GeoDataFrame(pool, geometry="geometry", crs="EPSG:4326").to_parquet(POOL_PATH)
    return gpd.GeoDataFrame(pool, geometry="geometry", crs="EPSG:4326")
