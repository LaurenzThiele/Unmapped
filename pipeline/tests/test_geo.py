import pytest
from shapely.geometry import MultiPolygon, Polygon, box

from unmapped.clues.frame import Frame
from unmapped.geo import area_km2, centroid_lonlat, crosses_antimeridian, unwrap, wrap_lon


def fiji_like() -> MultiPolygon:
    return MultiPolygon([box(178.0, -18.0, 180.0, -16.0), box(-180.0, -18.0, -179.0, -16.0)])


def test_antimeridian_unwrap_and_centroid() -> None:
    g = fiji_like()
    assert crosses_antimeridian(g)
    assert unwrap(g).bounds[0] == pytest.approx(178.0)
    assert unwrap(g).bounds[2] == pytest.approx(181.0)
    lon, lat = centroid_lonlat(g)
    assert lon == pytest.approx(179.5, abs=0.1)
    assert lat == pytest.approx(-17.0, abs=0.1)


def test_area_one_degree_at_equator() -> None:
    assert area_km2(box(0, 0, 1, 1)) == pytest.approx(12_309, rel=0.01)


def test_wrap_lon() -> None:
    assert wrap_lon(181) == pytest.approx(-179)
    assert wrap_lon(-181) == pytest.approx(179)


def test_frame_is_square_and_contains_district() -> None:
    g = Polygon([(10, 45), (11, 45), (11, 46.5), (10, 46)])
    f = Frame(45.7, 10.5, 120, g)
    m = f.mask()
    assert m.shape == (120, 120)
    assert 0.25 < m.mean() < 0.9
    assert m[0, :].max() == 0 and m[-1, :].max() == 0  # padding around the district
    w, s, e, n = f.lonlat_bounds(0)
    assert w < 10 and e > 11 and s < 45 and n > 46.5


def test_frame_across_antimeridian() -> None:
    f = Frame(-17.0, 179.5, 60, fiji_like())
    w, _, e, _ = f.lonlat_bounds(0)
    assert e - w < 10  # unwrapped, not a 360° span
    assert f.mask().sum() > 0
