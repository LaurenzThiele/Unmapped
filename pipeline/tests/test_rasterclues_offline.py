"""Raster clues rendered from small in-memory GeoTIFFs instead of remote COGs."""

from __future__ import annotations

from collections.abc import Callable

import numpy as np
import pytest
import rasterio
from affine import Affine
from rasterio.enums import Resampling
from rasterio.io import MemoryFile
from shapely.geometry import Polygon

from unmapped.clues import rasterclues
from unmapped.clues.frame import Frame
from unmapped.clues.rasters import read_lonlat, target_res_deg, warp_to_frame

DISTRICT = Polygon([(10.9, 47.9), (11.1, 47.9), (11.1, 48.1), (10.9, 48.1)])


def geotiff(
    fn: Callable[[np.ndarray, np.ndarray], np.ndarray],
    bounds: tuple[float, float, float, float] = (10.0, 47.0, 12.0, 49.0),
    size: int = 400,
    dtype: str = "float32",
) -> Callable[[], object]:
    """An opener for an in-memory lon/lat GeoTIFF whose values are fn(lon, lat)."""
    w, s, e, n = bounds
    tr = Affine((e - w) / size, 0, w, 0, -(n - s) / size, n)
    lon = w + (np.arange(size) + 0.5) * (e - w) / size
    lat = n - (np.arange(size) + 0.5) * (n - s) / size
    data = fn(*np.meshgrid(lon, lat)).astype(dtype)
    mem = MemoryFile()
    with mem.open(
        driver="GTiff",
        width=size,
        height=size,
        count=1,
        dtype=dtype,
        crs="EPSG:4326",
        transform=tr,
    ) as ds:
        ds.write(data, 1)
    return lambda: mem.open()


def frame(size: int = 120) -> Frame:
    return Frame(48.0, 11.0, size, DISTRICT)


def test_tiles_3deg_names_and_antimeridian_shift() -> None:
    assert rasterclues._tiles_3deg((10.5, 46.5, 11.5, 47.5)) == [("N45E009", 0.0)]
    names = dict(rasterclues._tiles_3deg((178.0, -1.0, 182.0, 1.0)))
    assert names["S03E177"] == 0.0
    assert names["S03W180"] == 360.0
    assert "N00W180" in names


def test_read_lonlat_window_and_outside() -> None:
    opener = geotiff(lambda lon, lat: lon * 10)
    got = read_lonlat(opener, (10.5, 47.5, 11.5, 48.5), 0.01)
    assert got is not None
    data, tr = got
    assert data.shape[0] > 10 and data.shape[1] > 10
    assert 104 < float(np.nanmean(data)) < 116
    assert tr.c == pytest.approx(10.5, abs=0.01)
    assert read_lonlat(opener, (20.0, 47.5, 21.0, 48.5), 0.01) is None


def test_read_lonlat_stitches_across_the_antimeridian() -> None:
    opener = geotiff(lambda lon, lat: np.sign(lon), bounds=(-180.0, -10.0, 180.0, 10.0), size=720)
    got = read_lonlat(opener, (179.0, -1.0, 181.0, 1.0), 0.5)
    assert got is not None
    data, tr = got
    half = data.shape[1] // 2
    assert np.nanmean(data[:, :half]) > 0  # east of 180 is the positive side, read first
    assert np.nanmean(data[:, half:]) < 0  # wrapped west half follows it
    assert tr.c == pytest.approx(179.0, abs=0.6)


def test_warp_to_frame_fills_grid() -> None:
    f = frame()
    got = read_lonlat(geotiff(lambda lon, lat: lat), f.lonlat_bounds(), target_res_deg(f))
    assert got is not None
    out = warp_to_frame(got[0], got[1], f)
    assert out.shape == f.shape
    assert not np.isnan(out).any()
    # north is up: the top row holds higher latitudes than the bottom row
    assert out[0].mean() > out[-1].mean()


def test_hillshade_flat_and_slope() -> None:
    flat = rasterclues.hillshade(np.zeros((20, 20)), 100.0)
    assert np.allclose(flat, flat[0, 0])
    ramp_dem = np.tile(np.arange(20, dtype="float64") * 50, (20, 1))
    sloped = rasterclues.hillshade(ramp_dem, 100.0)
    assert sloped.min() >= 0 and sloped.max() <= 1
    assert abs(float(sloped.mean()) - float(flat.mean())) > 0.01


def test_terrain_from_synthetic_dem(monkeypatch: pytest.MonkeyPatch) -> None:
    f = frame()
    _, xx = np.mgrid[0 : f.shape[0], 0 : f.shape[1]]
    dem = (xx * 15.0).astype("float32")
    monkeypatch.setattr(rasterclues, "elevation", lambda fr: (dem, "copernicus"))
    img, stats = rasterclues.terrain(f)
    assert img.size == (f.size_px, f.size_px)
    assert img.mode == "RGBA"
    assert stats["source"] == "copernicus"
    assert 0 < float(stats["min_m"]) < float(stats["mean_m"]) < float(stats["max_m"])


def test_elevation_falls_back_to_gedtm(monkeypatch: pytest.MonkeyPatch) -> None:
    f = frame()
    monkeypatch.setattr(rasterclues, "_url_exists", lambda url: False)
    monkeypatch.setattr(rasterclues, "remote", lambda url: geotiff(lambda lon, lat: lat * 0 + 700))
    dem, source = rasterclues.elevation(f)
    assert source == "gedtm30"
    assert dem.shape == f.shape
    assert float(dem.mean()) == pytest.approx(700, rel=0.01)


def test_landcover_mosaic_shares(monkeypatch: pytest.MonkeyPatch) -> None:
    f = frame(rasterclues.MOSAIC_CELLS * 2)
    monkeypatch.setattr(rasterclues, "_url_exists", lambda url: True)
    # west half tree cover (10), east half cropland (40)
    monkeypatch.setattr(
        rasterclues,
        "remote",
        lambda url: geotiff(lambda lon, lat: np.where(lon < 11.0, 10, 40), dtype="uint8"),
    )
    img, shares = rasterclues.landcover(f)
    assert img.size == (f.size_px, f.size_px)
    assert set(shares) == {"10", "40"}
    assert shares["10"] == pytest.approx(0.5, abs=0.1)
    assert sum(shares.values()) == pytest.approx(1.0, abs=0.02)


def test_landcover_rejects_size_not_multiple_of_cells(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(rasterclues, "_url_exists", lambda url: True)
    monkeypatch.setattr(
        rasterclues, "remote", lambda url: geotiff(lambda lon, lat: lon * 0 + 10, dtype="uint8")
    )
    with pytest.raises(ValueError, match="multiple"):
        rasterclues.landcover(frame(rasterclues.MOSAIC_CELLS * 2 + 1))


def test_lights_median_and_noise_floor(monkeypatch: pytest.MonkeyPatch) -> None:
    f = frame()
    monkeypatch.setattr(rasterclues, "light_urls", lambda: ["a", "b", "c"])
    monkeypatch.setattr(
        rasterclues, "remote", lambda url: geotiff(lambda lon, lat: np.where(lon < 11, 0.3, 30.0))
    )
    img, stats = rasterclues.lights(f)
    assert img.size == (f.size_px, f.size_px)
    # the dark half sits under the noise floor; the bright half is lit
    assert stats["lit_share"] == pytest.approx(0.5, abs=0.1)
    assert stats["mean_rad"] > 5


def test_lights_without_coverage_is_black(monkeypatch: pytest.MonkeyPatch) -> None:
    f = frame()
    monkeypatch.setattr(rasterclues, "light_urls", lambda: ["a"])
    monkeypatch.setattr(
        rasterclues, "remote", lambda url: geotiff(lambda lon, lat: lon, bounds=(50, 0, 51, 1))
    )
    _, stats = rasterclues.lights(f)
    assert stats == {"mean_rad": 0.0, "lit_share": 0.0}


def test_warp_tiles_skips_missing_tiles(monkeypatch: pytest.MonkeyPatch) -> None:
    f = frame()

    def fake_remote(url: str) -> Callable[[], object]:
        if url == "missing":

            def boom() -> object:
                raise rasterio.errors.RasterioIOError("HTTP response code: 404")

            return boom
        return geotiff(lambda lon, lat: lon * 0 + 5)

    monkeypatch.setattr(rasterclues, "remote", fake_remote)
    out, found = rasterclues._warp_tiles(
        f, [("missing", 0.0), ("ok", 0.0)], Resampling.bilinear, target_res_deg(f)
    )
    assert found == 1
    assert float(np.nanmean(out)) == pytest.approx(5.0)
