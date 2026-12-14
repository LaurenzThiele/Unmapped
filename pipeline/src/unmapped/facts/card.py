"""'About this place' cards, built from data with templates: no free text, no invented facts."""

from __future__ import annotations

import math
from typing import Any
from urllib.parse import quote, urlencode

import pandas as pd

from unmapped.facts.koppen import classify, describe
from unmapped.features.globals import LANDCOVER_NAMES
from unmapped.features.zonal import MONTHS

MONTH_NAMES = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
]
LANDCOVER_LABEL = {
    "tree": "forest",
    "shrub": "shrubland",
    "grass": "grassland",
    "crop": "cropland",
    "built": "built-up land",
    "bare": "bare ground",
    "snow": "snow and ice",
    "water": "water",
    "wetland": "wetland",
    "mangrove": "mangroves",
    "moss": "moss and lichen",
}


def round_sig(x: float, sig: int = 2) -> int:
    if x <= 0 or not math.isfinite(x):
        return 0
    return int(round(x, -math.floor(math.log10(abs(x))) + (sig - 1)))


def _season_text(pr: list[float]) -> str:
    total = sum(pr)
    if total <= 0:
        return "almost no rain all year"
    wettest = max(range(12), key=lambda i: pr[i])
    driest = min(range(12), key=lambda i: pr[i])
    ratio = (pr[wettest] + 1) / (pr[driest] + 1)
    if ratio < 2.2:
        return "rain spread fairly evenly through the year"
    return (
        f"a wet season peaking in {MONTH_NAMES[wettest]} "
        f"and a dry spell around {MONTH_NAMES[driest]}"
    )


def build_card(row: pd.Series, manifest: dict[str, Any], lights_pct: float) -> dict[str, Any]:
    """Card data for the result screen. Every value is derived from the pipeline's inputs."""
    tas = [float(row[f"tas_{m}"]) for m in MONTHS]
    pr = [float(row[f"pr_{m}"]) for m in MONTHS]
    code = classify(tas, pr, float(row["lat"]))
    hot = max(range(12), key=lambda i: tas[i])
    cold = min(range(12), key=lambda i: tas[i])
    stats = manifest.get("stats", {})
    terr = stats.get("terrain", {})
    lc_shares = {LANDCOVER_NAMES[int(k)]: float(v) for k, v in stats.get("landcover", {}).items()}
    lc_top = sorted(lc_shares.items(), key=lambda kv: -kv[1])[:2]
    lc_text = " and ".join(f"{LANDCOVER_LABEL[k]} ({v:.0%})" for k, v in lc_top if v >= 0.05)

    places = stats.get("names", {}).get("places", [])
    main_place = None
    if isinstance(row.get("place"), str):
        main_place = {"name": row["place"], "wikidata": row.get("place_wikidata")}
    elif places:
        p0 = places[0]
        main_place = {"name": p0.get("name_en") or p0.get("name"), "wikidata": p0.get("wikidata")}

    name = str(row["name"])
    region = row.get("region") if isinstance(row.get("region"), str) else None
    country = str(row["country"])
    level_label = "second-level district" if int(row["level"]) == 2 else "first-level region"

    if lights_pct >= 0.85:
        night = "one of the brightest districts on Earth at night"
    elif lights_pct >= 0.6:
        night = "brighter at night than most districts"
    elif lights_pct >= 0.3:
        night = "moderately lit at night"
    else:
        night = "mostly dark at night"

    elev_min = terr.get("min_m", row.get("elev_min", 0))
    elev_max = terr.get("max_m", row.get("elev_max", 0))
    relief = float(elev_max) - float(elev_min)
    terrain_text = "flat" if relief < 150 else "hilly" if relief < 800 else "mountainous"

    why = (
        f"A {describe(code)} climate (Köppen {code}) with {_season_text(pr)}. "
        f"The land is {terrain_text}, from about {max(0, round(float(elev_min), -1)):,.0f} m to "
        f"{round(float(elev_max), -1):,.0f} m above sea level"
        + (f", mostly {lc_text}" if lc_text else "")
        + f". It is {night}."
    )
    search = ", ".join(x for x in (name, region, country) if x)
    links = {
        "wikipedia": "https://en.wikipedia.org/w/index.php?" + urlencode({"search": search}),
        "osm": f"https://www.openstreetmap.org/#map=9/{float(row['lat']):.3f}/{float(row['lon']):.3f}",
    }
    if main_place and isinstance(main_place.get("wikidata"), str) and main_place["wikidata"]:
        links["main_place"] = (
            "https://www.wikidata.org/wiki/Special:GoToLinkedPage/enwiki/"
            + quote(main_place["wikidata"])
        )
    return {
        "name": name,
        "region": region,
        "country": country,
        "level": level_label,
        "population": round_sig(float(row["population"]), 2),
        "area_km2": round_sig(float(row["area_km2"]), 2),
        "koppen": code,
        "climate": describe(code),
        "warmest": {"month": hot + 1, "tas": round(tas[hot], 1)},
        "coldest": {"month": cold + 1, "tas": round(tas[cold], 1)},
        "precip_mm": round(sum(pr)),
        "elevation": [round(float(elev_min)), round(float(elev_max))],
        "landcover": [[LANDCOVER_LABEL[k], round(v, 2)] for k, v in lc_top],
        "main_place": main_place["name"] if main_place else None,
        "why": why,
        "links": links,
    }
