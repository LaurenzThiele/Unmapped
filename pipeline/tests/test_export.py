"""Puzzle encoding, answer geometry and text clean-up."""

from __future__ import annotations

import json

from shapely.geometry import MultiPolygon, Polygon, box

from unmapped.export.build import fix_text
from unmapped.export.puzzles import answer_geometry, bbox, decode, encode


def test_encode_roundtrip_and_opacity() -> None:
    payload = {"rounds": [{"card": {"name": "Zürich", "country": "Switzerland"}}]}
    blob = encode(payload, "d42")
    assert decode(blob, "d42") == payload
    assert "Switzerland" not in blob and "Zürich" not in blob
    assert encode(payload, "d43") != blob  # key depends on the label


def test_decode_with_wrong_label_fails() -> None:
    blob = encode({"a": 1}, "d1")
    try:
        out = decode(blob, "d2")
    except (UnicodeDecodeError, json.JSONDecodeError):
        return
    assert out != {"a": 1}


def test_answer_geometry_flat_rings() -> None:
    g = box(10, 40, 11, 41)
    rings = answer_geometry(g, 9000)
    assert len(rings) == 1 and len(rings[0]) == 1
    flat = rings[0][0]
    assert len(flat) % 2 == 0 and len(flat) >= 6
    assert all(round(v, 4) == v for v in flat)


def test_answer_geometry_antimeridian_is_unwrapped() -> None:
    # A district split at 180°: two parts in [179, 180] and [-180, -179].
    g = MultiPolygon([box(179, -17, 180, -16), box(-180, -17, -179, -16)])
    rings = answer_geometry(g, 20000)
    lons = [v for poly in rings for ring in poly for v in ring[0::2]]
    assert min(lons) >= 179 - 1e-6 and max(lons) <= 181 + 1e-6
    b = bbox(g)
    assert b[0] >= 179 - 1e-6 and b[2] <= 181 + 1e-6


def test_answer_geometry_drops_specks_and_keeps_holes() -> None:
    outer = Polygon(
        [(0, 0), (2, 0), (2, 2), (0, 2)], [[(0.5, 0.5), (1.5, 0.5), (1.5, 1.5), (0.5, 1.5)]]
    )
    speck = box(5, 5, 5.001, 5.001)
    rings = answer_geometry(MultiPolygon([outer, speck]), 40000)
    assert len(rings) == 1
    assert len(rings[0]) == 2  # exterior + hole


def test_fix_text() -> None:
    assert fix_text("RegiÃ³n Metropolitana") == "Región Metropolitana"
    assert fix_text("PODGORIA") == "Podgoria"
    assert fix_text("Åland") == "Åland"
    assert fix_text("DC") == "DC"
    assert fix_text("  ") is None
    assert fix_text(None) is None


def test_shared_fixture_matches() -> None:
    """The fixture decoded by the TypeScript tests must stay in sync with the Python encoder."""
    from pathlib import Path

    fx = json.loads((Path(__file__).parent / "data" / "encoded_fixture.json").read_text())
    assert encode(fx["payload"], fx["label"]) == fx["blob"]
