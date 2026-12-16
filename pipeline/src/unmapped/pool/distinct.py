"""Distinctiveness: how unlike a district is to its look-alikes in *other* regions.

Each district gets a weighted, standardised feature vector (monthly climate, terrain,
land cover, night lights). For each district we look up its nearest neighbours in
feature space, keep only those more than ``MIN_KM`` away (look-alikes a player could
confuse it with), and average the feature distance to the closest ``K`` of them.
A high value means the clues point to one place; it lowers the district's par.
"""

from __future__ import annotations

import logging

import numpy as np
import pandas as pd
from scipy.spatial import cKDTree

from unmapped.features.globals import LANDCOVER_NAMES
from unmapped.features.zonal import MONTHS

log = logging.getLogger(__name__)

MIN_KM = 1500.0
K = 10

GROUPS: dict[str, tuple[list[str], float]] = {
    "temperature": ([f"tas_{m}" for m in MONTHS], 3.0),
    "precipitation": ([f"pr_{m}" for m in MONTHS], 2.0),
    "terrain": (["elev_mean", "elev_std"], 2.0),
    "landcover": ([f"lc_{n}" for n in LANDCOVER_NAMES.values()], 2.0),
    "lights": (["lights_mean"], 1.0),
}


def feature_matrix(df: pd.DataFrame) -> np.ndarray:
    cols = []
    for names, weight in GROUPS.values():
        block: pd.DataFrame = df[names].astype(float).copy()
        if names[0].startswith("pr_"):
            block = block.clip(lower=0).apply(np.log1p)
        if names[0] == "elev_mean":
            block = block.apply(lambda v: np.sign(v) * np.log1p(v.abs() / 100))
        if names[0] == "lights_mean":
            block = (block.clip(lower=0) * 10).apply(np.log1p)
        z = (block - block.mean()) / block.std(ddof=0).replace(0, 1)
        cols.append(z.fillna(0).to_numpy() * np.sqrt(weight / len(names)))
    return np.hstack(cols)


def _unit_vectors(lat: np.ndarray, lon: np.ndarray) -> np.ndarray:
    la, lo = np.radians(lat), np.radians(lon)
    return np.column_stack([np.cos(la) * np.cos(lo), np.cos(la) * np.sin(lo), np.sin(la)])


def distinctiveness(df: pd.DataFrame, k_query: int = 400) -> pd.Series:
    X = feature_matrix(df)
    xyz = _unit_vectors(df["lat"].to_numpy(), df["lon"].to_numpy())
    chord_min = 2 * np.sin(MIN_KM / 6371.0088 / 2)
    tree = cKDTree(X)
    k_query = min(k_query, len(df))
    dist, idx = tree.query(X, k=k_query)
    out = np.empty(len(df))
    for i in range(len(df)):
        far = np.linalg.norm(xyz[idx[i]] - xyz[i], axis=1) > chord_min
        d = dist[i][far][:K]
        if len(d) < K:  # extremely unusual district: no look-alikes within k_query
            d = np.append(d, np.full(K - len(d), dist[i][-1]))
        out[i] = d.mean()
    return pd.Series(out, index=df.index)


def add_distinctiveness(pool: pd.DataFrame) -> pd.DataFrame:
    from unmapped.pool.build import POOL_PATH

    log.info("distinctiveness for %d districts", len(pool))
    pool = pool.copy()
    pool["distinct_raw"] = distinctiveness(pool)
    pool["distinct"] = pool["distinct_raw"].rank(pct=True)
    pool.to_parquet(POOL_PATH)
    return pool
