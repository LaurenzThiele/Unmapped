import xml.etree.ElementTree as ET

import numpy as np
import pytest
from shapely.geometry import box

from unmapped.clues.climate import climate_svg
from unmapped.clues.frame import Frame
from unmapped.clues.style import HYPSO_STOPS, ramp
from unmapped.clues.svgclues import _nice_length_km, names_svg, silhouette_svg
from unmapped.facts.card import round_sig


def test_climate_svg_is_valid_xml_and_needs_12_months() -> None:
    svg = climate_svg([20.0] * 12, [10.0] * 12)
    ET.fromstring(svg)
    with pytest.raises(ValueError):
        climate_svg([1.0] * 11, [1.0] * 12)


def test_names_svg_escapes_and_places_labels() -> None:
    f = Frame(0.0, 0.0, 240, box(-0.5, -0.5, 0.5, 0.5))
    places = [
        {"name": "A & B <x>", "x": 0.0, "y": 0.0},
        {"name": "東京", "x": 20000.0, "y": 20000.0},
    ]
    svg, placed = names_svg(f, places)
    ET.fromstring(svg)
    assert placed == 2
    assert "&amp;" in svg and "<x>" not in svg


def test_silhouette_has_scale_bar() -> None:
    f = Frame(0.0, 0.0, 240, box(-0.5, -0.5, 0.5, 0.5), pad=3)
    svg = silhouette_svg(f, f.geom_local, [], [])
    ET.fromstring(svg)
    assert " km<" in svg


def test_nice_scale_lengths() -> None:
    assert _nice_length_km(400) == 100
    assert _nice_length_km(30) == 5
    assert _nice_length_km(9) == 2


def test_ramp_and_rounding() -> None:
    rgb = ramp(np.array([[0.0, 6500.0]]), HYPSO_STOPS)
    assert rgb.shape == (1, 2, 3) and tuple(rgb[0, 1]) == (255, 255, 255)
    assert round_sig(123_456) == 120_000
    assert round_sig(0) == 0
