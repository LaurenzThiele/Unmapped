"""Zonal statistics of the global layers for every district (exactextract)."""

from __future__ import annotations

import logging

import geopandas as gpd
import numpy as np
import pandas as pd
from exactextract import exact_extract

from unmapped.features.globals import GLOBAL_DIR, LANDCOVER_CLASSES, LANDCOVER_NAMES

log = logging.getLogger(__name__)

MONTHS = ("jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec")


def _extract(gdf: gpd.GeoDataFrame, raster: str, ops: list[str]) -> pd.DataFrame:
    df = exact_extract(
        str(GLOBAL_DIR / raster),
        gdf[["uid", "geometry"]],
        ops,
        include_cols=["uid"],
        output="pandas",
        strategy="feature-sequential",
    )
    assert isinstance(df, pd.DataFrame)
    return df.set_index("uid")


def zonal_features(gdf: gpd.GeoDataFrame) -> pd.DataFrame:
    """Return a DataFrame indexed by uid with population, climate, terrain, lights, land cover."""
    parts = []
    log.info("zonal: population")
    pop = _extract(gdf, "gpw_pop_2020.tif", ["sum"]).rename(columns={"sum": "population"})
    parts.append(pop)

    for var in ("tas", "pr"):
        log.info("zonal: %s", var)
        df = _extract(gdf, f"era5_{var}.tif", ["mean"])
        df.columns = [f"{var}_{m}" for m in MONTHS]
        parts.append(df)

    log.info("zonal: terrain")
    dem = _extract(gdf, "dem_gedtm.tif", ["mean", "stdev", "min", "max"])
    dem.columns = ["elev_mean", "elev_std", "elev_min", "elev_max"]
    parts.append(dem)

    log.info("zonal: lights")
    li = _extract(gdf, "viirs_median.tif", ["mean", "max"])
    li.columns = ["lights_mean", "lights_max"]
    parts.append(li)

    log.info("zonal: land cover")
    lc = _extract(gdf, "worldcover_2arcmin.tif", ["unique", "frac"])
    rows = []
    for uid, (vals, fracs) in lc[["unique", "frac"]].iterrows():
        row = dict.fromkeys((f"lc_{LANDCOVER_NAMES[c]}" for c in LANDCOVER_CLASSES), 0.0)
        for v, f in zip(np.atleast_1d(vals), np.atleast_1d(fracs), strict=False):
            v = int(v)
            if v in LANDCOVER_NAMES:
                row[f"lc_{LANDCOVER_NAMES[v]}"] += float(f)
        rows.append(pd.Series(row, name=uid))
    lc_df = pd.DataFrame(rows)
    # Normalise to land-cover classes only (0 = no data / outside tiles = ocean).
    tot = lc_df.sum(axis=1).replace(0, np.nan)
    lc_df = lc_df.div(tot, axis=0).fillna(0)
    parts.append(lc_df)

    out = pd.concat(parts, axis=1)
    out.index.name = "uid"
    return out
