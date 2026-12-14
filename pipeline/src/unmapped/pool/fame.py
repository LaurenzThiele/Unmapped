"""Fame score: how likely an average player is to know where a district is."""

from __future__ import annotations

import difflib

import geopandas as gpd
import numpy as np
import pandas as pd

from unmapped import paths


def place_scores() -> gpd.GeoDataFrame:
    """Natural Earth populated places with a 0-1.5 'renown' score."""
    ne = gpd.read_file(paths.RAW / "naturalearth" / "ne_10m_populated_places.geojson")
    cla = ne["FEATURECLA"].fillna("")
    score = (10 - ne["SCALERANK"].clip(0, 10)) / 10
    score = score + 0.35 * (ne["ADM0CAP"].fillna(0) > 0) + 0.1 * cla.str.contains("Admin-1 cap")
    score = score + 0.15 * (ne["WORLDCITY"].fillna(0) > 0) + 0.1 * (ne["MEGACITY"].fillna(0) > 0)
    return gpd.GeoDataFrame(
        {
            "place": ne["NAME"],
            "place_wikidata": ne["WIKIDATAID"],
            "place_pop": ne["POP_MAX"],
            "renown": score.astype(float),
            "is_capital": ne["ADM0CAP"].fillna(0) > 0,
            "place_adm0": ne["ADM0_A3"],
            "place_adm1": ne["ADM1NAME"],
        },
        geometry=ne.geometry,
        crs="EPSG:4326",
    )


def _similar(a: object, b: object) -> float:
    if not isinstance(a, str) or not isinstance(b, str):
        return 0.0
    a2, b2 = a.casefold(), b.casefold()
    if a2 in b2 or b2 in a2:
        return 1.0
    return difflib.SequenceMatcher(None, a2, b2).ratio()


def best_places(districts: gpd.GeoDataFrame) -> pd.DataFrame:
    """Most renowned Natural Earth place inside each district (uid-indexed).

    A place is credited only if it lies in the same country and its admin-1 name agrees
    with the district's region (or the place name with the district name). This guards
    against cross-border points (Monaco in Alpes-Maritimes) and mislabelled source
    polygons, which would otherwise put a wrong "main town" on the card.
    """
    places = place_scores()
    cols = ["uid", "iso3", "name", "region", "geometry"]
    j = gpd.sjoin(places, districts[cols], predicate="within")
    known = set(districts["iso3"])
    same_country = (j["place_adm0"] == j["iso3"]) | ~j["place_adm0"].isin(known)
    agree = [
        max(_similar(a1, reg), _similar(a1, nm), _similar(pl, nm)) >= 0.5
        for a1, reg, nm, pl in zip(j["place_adm1"], j["region"], j["name"], j["place"], strict=True)
    ]
    j = j[same_country & pd.Series(agree, index=j.index)]
    j = j.sort_values("renown", ascending=False).drop_duplicates("uid")
    return j.set_index("uid")[["place", "place_wikidata", "place_pop", "renown", "is_capital"]]


def fame_score(df: pd.DataFrame) -> pd.Series:
    """Combine place renown, district population and country familiarity into 0-1."""
    place = df["renown"].fillna(0).clip(0, 1.5) / 1.5
    pop = ((np.log10(df["population"].clip(lower=1)) - 4) / 3).clip(0, 1)
    lab = ((7 - df["country_labelrank"].fillna(7)) / 6).clip(0, 1)
    cpop = ((np.log10(df["country_pop"].fillna(1e6).clip(lower=1)) - 6) / 3).clip(0, 1)
    country = 0.6 * lab + 0.4 * cpop
    return (0.55 * place + 0.25 * pop + 0.20 * country).astype(float)


def assign_tiers(fame: pd.Series, cuts: tuple[float, ...] = (0.025, 0.12, 0.35, 0.65)) -> pd.Series:
    """Tier 1 = top 2.5 % by fame, 2 = next 9.5 %, 3 = next 23 %, 4 = next 30 %, 5 = rest."""
    rank = fame.rank(ascending=False, pct=True, method="first")
    tier = np.searchsorted(np.asarray(cuts, dtype=float), rank.to_numpy(dtype=float)) + 1
    return pd.Series(tier.astype("int8"), index=fame.index)
