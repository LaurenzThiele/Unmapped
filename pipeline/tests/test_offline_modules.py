"""Offline tests for pipeline logic that does not need network data."""

from __future__ import annotations

from pathlib import Path

import numpy as np
import pandas as pd
import pytest
from PIL import Image
from shapely.geometry import box

from unmapped.clues.frame import Frame
from unmapped.clues.leakcheck import webp_chunks
from unmapped.clues.render import compose, draw_outline, save_webp
from unmapped.config import CLUE_TYPES, game_config
from unmapped.export.build import clue_problems, lights_percentiles, round_payload
from unmapped.facts.card import build_card, round_sig
from unmapped.features.globals import LANDCOVER_NAMES
from unmapped.features.zonal import MONTHS
from unmapped.par.compute import difficulty_factor, par_for
from unmapped.pool.distinct import distinctiveness
from unmapped.pool.fame import _similar

TAS = [3, 4, 8, 12, 16, 20, 23, 22, 18, 13, 8, 4]
PR = [60, 50, 55, 50, 60, 55, 40, 45, 55, 70, 75, 70]


def district_row(**kw: object) -> pd.Series:
    row: dict[str, object] = {
        "uid": "abc123",
        "name": "Testshire",
        "region": "Middle Region",
        "country": "Exampleland",
        "level": 2,
        "lat": 48.0,
        "lon": 11.0,
        "population": 123_456,
        "area_km2": 1_234.0,
        "place": "Testville",
        "place_wikidata": "Q42",
        "tier": 3,
        "par": 3,
        "elev_min": 400.0,
        "elev_max": 1300.0,
        "lights_mean": 1.0,
        "geometry": box(10.8, 47.8, 11.2, 48.2),
    }
    row.update({f"tas_{m}": t for m, t in zip(MONTHS, TAS, strict=True)})
    row.update({f"pr_{m}": p for m, p in zip(MONTHS, PR, strict=True)})
    row.update(kw)
    return pd.Series(row)


def manifest(**stats: object) -> dict[str, object]:
    base = {
        "landcover": {"10": 0.55, "40": 0.3, "50": 0.15},
        "terrain": {"min_m": 400.0, "max_m": 1300.0},
        "names": {"placed": 5, "places": [{"name": "Testville", "name_en": "Testville"}]},
        "roads": {"segments": 300},
    }
    base.update(stats)
    return {"assets": {c: f"{i:020x}.svg" for i, c in enumerate(CLUE_TYPES)}, "stats": base}


def test_round_sig() -> None:
    assert round_sig(123_456) == 120_000
    assert round_sig(987, 1) == 1000
    assert round_sig(0) == 0
    assert round_sig(float("nan")) == 0


def test_card_is_built_from_data() -> None:
    card = build_card(district_row(), manifest(), lights_pct=0.7)
    assert card["name"] == "Testshire"
    assert card["koppen"].startswith("D") or card["koppen"].startswith("C")
    assert card["warmest"] == {"month": 7, "tas": 23.0}
    assert card["coldest"]["month"] == 1
    assert card["precip_mm"] == sum(PR)
    assert card["population"] == 120_000
    assert card["main_place"] == "Testville"
    assert "forest (55%)" in card["why"]
    assert "brighter at night than most" in card["why"]
    assert "mountainous, from about 400 m to 1,300 m" in card["why"]
    assert card["links"]["main_place"].endswith("/enwiki/Q42")
    assert "search=Testshire" in card["links"]["wikipedia"]


def test_card_falls_back_to_osm_place() -> None:
    card = build_card(district_row(place=None, place_wikidata=None), manifest(), 0.1)
    assert card["main_place"] == "Testville"
    assert "main_place" not in card["links"]
    assert "mostly dark at night" in card["why"]


def test_round_payload_and_problems() -> None:
    m = manifest()
    p = round_payload(district_row(region="RegiÃ³n Norte"), m, 0.5)
    assert p["card"]["region"] == "Región Norte"
    assert len(p["clues"]) == len(CLUE_TYPES)
    assert p["answer"]["rings"] and len(p["answer"]["bbox"]) == 4
    assert 10.8 < p["answer"]["centre"][0] < 11.2
    assert clue_problems(m) == []
    assert clue_problems(None) == ["missing"]
    thin = manifest(names={"placed": 1}, roads={"segments": 2})
    assert clue_problems(thin) == ["names", "roads"]


def test_lights_percentiles() -> None:
    pool = pd.DataFrame({"uid": list("abcd"), "lights_mean": [0.0, 1.0, 5.0, 50.0]})
    pct = lights_percentiles(pool)
    assert pct["d"] == 1.0 and pct["a"] == 0.25


def test_par_grows_with_difficulty() -> None:
    cfg = game_config()
    assert difficulty_factor(1, 1.0) < difficulty_factor(5, 0.0)
    easy = par_for(1, 0.9, 2000, cfg)
    hard = par_for(5, 0.1, 2000, cfg)
    assert 1 <= easy <= hard <= len(cfg.clue_caps)


def test_distinctiveness_ranks_unique_districts_higher() -> None:
    rng = np.random.default_rng(0)
    rows = []
    for i in range(60):  # 60 similar temperate districts spread round the world
        r = {f"tas_{m}": t + rng.normal(0, 0.3) for m, t in zip(MONTHS, TAS, strict=True)}
        r.update({f"pr_{m}": p for m, p in zip(MONTHS, PR, strict=True)})
        r.update({"lat": -60 + 2 * i, "lon": (i * 37) % 360 - 180})
        rows.append(r)
    odd = {f"tas_{m}": 30.0 for m in MONTHS} | {f"pr_{m}": 0.0 for m in MONTHS}
    rows.append(odd | {"lat": 23.0, "lon": 10.0})
    df = pd.DataFrame(rows)
    for n in LANDCOVER_NAMES.values():
        df[f"lc_{n}"] = 0.0
    df["lc_tree"] = 1.0
    df.loc[len(df) - 1, ["lc_tree", "lc_bare"]] = [0.0, 1.0]
    df["elev_mean"], df["elev_std"], df["lights_mean"] = 300.0, 50.0, 1.0
    d = distinctiveness(df, k_query=40)
    assert d.idxmax() == len(df) - 1


def test_similar_names() -> None:
    assert 0.0 < _similar("Moskva", "Moscow City") < 1.0
    assert _similar("Hessen", "Hessen") == 1.0
    assert _similar("Paris", "Paris 1er") == 1.0
    assert _similar(None, "x") == 0.0


def test_render_outline_and_clean_webp(tmp_path: Path) -> None:
    f = Frame(48.0, 11.0, 120, box(10.8, 47.8, 11.2, 48.2))
    rgb = np.full((120, 120, 3), 200, dtype="uint8")
    img = compose(rgb, f.mask())
    assert img.mode == "RGBA"
    alpha = np.asarray(img)[:, :, 3]
    assert alpha[60, 60] == 255 and alpha[0, 0] == 0
    out = draw_outline(img, f)
    assert out.size == (120, 120)
    out.info["exif"] = b"Exif\x00\x00secret"
    n = save_webp(out, tmp_path / "x.webp", 70)
    data = (tmp_path / "x.webp").read_bytes()
    assert n == len(data)
    assert not {"EXIF", "XMP ", "ICCP"} & set(webp_chunks(data))
    assert Image.open(tmp_path / "x.webp").size == (120, 120)


def test_playtest_on_tiny_schedule() -> None:
    from unmapped.sim.playtest import run_playtest

    pool = pd.DataFrame(
        {
            "uid": [f"u{i}" for i in range(10)],
            "lat": np.linspace(-40, 60, 10),
            "lon": np.linspace(-120, 150, 10),
            "area_km2": 2000.0,
            "tier": [1, 2, 3, 4, 5] * 2,
            "distinct": 0.5,
        }
    )
    days = pd.DataFrame(
        {"day": [1] * 5 + [2] * 5, "round": [1, 2, 3, 4, 5] * 2, "uid": pool["uid"]}
    )
    res = run_playtest(pool, days, game_config(), seeds=1)
    assert list(res.per_day.index) == [1, 2]
    assert (res.per_day["expert"] >= res.per_day["beginner"]).all()
    assert res.per_round.shape[0] == 5


@pytest.mark.parametrize("label", ["", "  "])
def test_blank_text(label: str) -> None:
    from unmapped.export.build import fix_text

    assert fix_text(label) is None


def test_svg_path_repairs_invalid_geometry() -> None:
    """A bow-tie polygon (invalid) must be repaired, not raise a GEOS TopologyException."""
    from shapely.geometry import Polygon

    from unmapped.clues.frame import Frame
    from unmapped.clues.svgclues import svg_path

    frame = Frame(
        48.0, 11.0, 100, Polygon([(10.97, 47.98), (11.03, 47.98), (11.03, 48.02), (10.97, 48.02)])
    )
    bowtie = Polygon([(-1000, -1000), (1000, 1000), (1000, -1000), (-1000, 1000)])  # frame metres
    assert not bowtie.is_valid
    assert svg_path(frame, bowtie).startswith("M")


def test_prefer_rendered_weights_and_drops() -> None:
    import pandas as pd

    from unmapped.pipeline_steps import RENDERED_PREFERENCE, prefer_rendered

    pool = pd.DataFrame({"uid": ["ok", "weak", "new", "excluded"], "quality": [1.0, 1.0, 1.0, 0.0]})
    probs = {"ok": [], "weak": ["names"], "new": ["missing"], "excluded": []}
    out = prefer_rendered(pool, probs.__getitem__).set_index("uid")["quality"]
    assert out.to_dict() == {"ok": RENDERED_PREFERENCE, "new": 1.0}


def test_country_names_in_matches_whole_words_only() -> None:
    from unmapped.clues.leakcheck import country_names_in

    names = ["Peru", "Lebanon", "Chad", "Oman"]
    assert country_names_in("New Lebanon", names) == ["Lebanon"]
    assert country_names_in("Perugia", names) == []
    assert country_names_in("Romania Street", ["Oman"]) == []
    assert country_names_in("Chad", names) == ["Chad"]
