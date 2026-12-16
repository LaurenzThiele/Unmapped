"""Load geoBoundaries CGAZ districts (ADM2, with ADM1 fallback) and country metadata."""

from __future__ import annotations

import hashlib
import logging

import geopandas as gpd
import pandas as pd

from unmapped import paths
from unmapped.config import pipeline_config
from unmapped.geo import make_valid
from unmapped.sources import download

log = logging.getLogger(__name__)

GB_DIR = paths.RAW / "geoboundaries"
NE_DIR = paths.RAW / "naturalearth"


def fetch() -> None:
    """Download CGAZ ADM0-2, the gbOpen metadata table and Natural Earth layers."""
    cfg = pipeline_config()
    for level in (0, 1, 2):
        url = cfg.source("geoboundaries_cgaz").format(level=level)
        download(url, GB_DIR / f"geoBoundariesCGAZ_ADM{level}.gpkg")
    download(cfg.source("geoboundaries_meta"), GB_DIR / "geoBoundariesOpen-meta.csv")
    for key, name in (
        ("natural_earth_places", "ne_10m_populated_places.geojson"),
        ("natural_earth_countries", "ne_50m_admin_0_countries.geojson"),
    ):
        url = cfg.source(key).replace("_simple", "")
        download(url, NE_DIR / name)


def stable_uid(shape_id: str) -> str:
    """Short opaque ID that does not reveal the district or its country."""
    return hashlib.sha1(f"unmapped:{shape_id}".encode()).hexdigest()[:12]


def country_table() -> pd.DataFrame:
    """One row per ISO3: English name, continent and sub-region, data licence."""
    meta = pd.read_csv(GB_DIR / "geoBoundariesOpen-meta.csv")
    adm0 = meta[meta["boundaryType"] == "ADM0"].drop_duplicates("boundaryISO")
    out = adm0[["boundaryISO", "boundaryName", "Continent", "UNSDG-subregion"]].rename(
        columns={
            "boundaryISO": "iso3",
            "boundaryName": "country",
            "Continent": "continent",
            "UNSDG-subregion": "subregion",
        }
    )
    lic = (
        meta[meta["boundaryType"].isin(["ADM1", "ADM2"])]
        .groupby(["boundaryISO", "boundaryType"])["boundaryLicense"]
        .first()
        .unstack()
    )
    out = out.merge(lic, left_on="iso3", right_index=True, how="left")
    ne = gpd.read_file(NE_DIR / "ne_50m_admin_0_countries.geojson", ignore_geometry=True)
    ne_iso = ne["ISO_A3"].where(ne["ISO_A3"] != "-99", ne["ADM0_A3"])
    ne_tab = pd.DataFrame(
        {
            "iso3": ne_iso,
            "country_en": ne["NAME_EN"],
            "country_labelrank": ne["LABELRANK"],
            "country_pop": ne["POP_EST"],
            "country_wikidata": ne["WIKIDATAID"],
        }
    ).drop_duplicates("iso3")
    out = out.merge(ne_tab, on="iso3", how="left")
    out["country"] = out["country_en"].fillna(out["country"])
    return out.drop(columns=["country_en"]).reset_index(drop=True)


def _read_level(level: int) -> gpd.GeoDataFrame:
    gdf = gpd.read_file(GB_DIR / f"geoBoundariesCGAZ_ADM{level}.gpkg")
    gdf = gdf.set_crs("EPSG:4326", allow_override=True)
    return gdf


def load_districts() -> tuple[gpd.GeoDataFrame, pd.DataFrame]:
    """Return (districts, coverage table).

    Districts are ADM2 units, plus ADM1 units for countries that have no ADM2 units in
    CGAZ. Columns: uid, shape_id, name, region, iso3, level, geometry.
    """
    adm0 = _read_level(0)
    adm1 = _read_level(1)
    adm2 = _read_level(2)
    # CGAZ ADM2 already substitutes ADM1 (or ADM0) units for countries without ADM2
    # data (shapeType tells which). Disputed areas (shapeType DISP, numeric groups) are
    # dropped: they have no single country to name on the result card.
    keep = adm2["shapeType"].isin(["ADM2", "ADM1"]) & adm2["shapeGroup"].str.isalpha()
    if not pipeline_config().pool.adm1_fallback:
        keep &= adm2["shapeType"] == "ADM2"
    districts = adm2[keep].copy()
    districts["level"] = districts["shapeType"].str[-1].astype(int)
    log.info(
        "CGAZ ADM2 layer: %d ADM2 units, %d ADM1 fallback units, %d dropped (disputed/ADM0)",
        int((districts["level"] == 2).sum()),
        int((districts["level"] == 1).sum()),
        int((~keep).sum()),
    )
    districts = gpd.GeoDataFrame(districts, geometry="geometry", crs="EPSG:4326")
    districts["geometry"] = districts.geometry.apply(make_valid)
    districts = districts[~districts.geometry.is_empty & districts.geometry.notna()]

    # Parent region (ADM1 name) for ADM2 units, via a representative point.
    pts = gpd.GeoDataFrame(
        {"idx": districts.index, "iso3": districts["shapeGroup"]},
        geometry=districts.geometry.representative_point(),
        crs="EPSG:4326",
    )
    j = gpd.sjoin(pts, adm1[["shapeName", "shapeGroup", "geometry"]], predicate="within")
    j = j[j["iso3"] == j["shapeGroup"]].drop_duplicates("idx").set_index("idx")
    districts["region"] = j["shapeName"].reindex(districts.index)
    districts.loc[districts["level"] == 1, "region"] = None

    out = gpd.GeoDataFrame(
        {
            "uid": districts["shapeID"].map(stable_uid),
            "shape_id": districts["shapeID"],
            "name": districts["shapeName"].fillna("").str.strip(),
            "region": districts["region"],
            "iso3": districts["shapeGroup"],
            "level": districts["level"].astype("int8"),
        },
        geometry=districts.geometry.values,
        crs="EPSG:4326",
    )
    out = out.drop_duplicates("uid").reset_index(drop=True)

    countries = {g for g in adm0["shapeGroup"] if str(g).isalpha()}
    coverage = pd.DataFrame(
        {
            "iso3": sorted(countries | set(out["iso3"])),
        }
    )
    counts = out.groupby(["iso3", "level"]).size().unstack(fill_value=0)
    coverage = coverage.merge(counts, left_on="iso3", right_index=True, how="left").fillna(0)
    coverage = coverage.rename(columns={1: "adm1_units", 2: "adm2_units"})
    for col in ("adm1_units", "adm2_units"):
        if col not in coverage:
            coverage[col] = 0
    coverage["level_used"] = coverage.apply(
        lambda r: "ADM2" if r["adm2_units"] > 0 else ("ADM1" if r["adm1_units"] > 0 else "none"),
        axis=1,
    )
    return out, coverage
