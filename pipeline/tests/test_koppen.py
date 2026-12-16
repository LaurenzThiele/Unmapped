import pytest

from unmapped.facts.koppen import classify, describe

CASES = {
    # name: (tas, pr, lat, expected)
    "London": (
        [5.2, 5.3, 7.6, 9.9, 13.3, 16.4, 18.7, 18.5, 15.7, 12.0, 8.0, 5.5],
        [55, 41, 42, 44, 49, 45, 45, 50, 49, 69, 59, 55],
        51.5,
        "Cfb",
    ),
    "Cairo": (
        [14, 15, 17.5, 21, 25, 27.5, 28.5, 28.5, 26.5, 24, 19.5, 15.5],
        [5, 4, 3, 1, 0, 0, 0, 0, 0, 1, 3, 5],
        30.0,
        "BWh",
    ),
    "Singapore": (
        [26.5, 27, 27.5, 28, 28.3, 28.3, 28, 28, 27.7, 27.6, 27, 26.5],
        [240, 160, 180, 170, 170, 130, 150, 150, 140, 160, 250, 290],
        1.3,
        "Af",
    ),
    "Rome": (
        [8, 9, 11, 14, 18, 22, 25, 25, 21.5, 17, 12, 9],
        [70, 70, 60, 60, 40, 25, 15, 30, 70, 110, 110, 85],
        41.9,
        "Csa",
    ),
    "Yakutsk": (
        [-39, -34, -21, -5, 7.5, 16, 19.5, 15.5, 6, -8, -28, -37],
        [8, 6, 5, 8, 19, 34, 41, 39, 24, 16, 13, 9],
        62.0,
        "Dfd",
    ),
    "Sydney (southern hemisphere)": (
        [23.5, 23.5, 22, 19.5, 16.5, 14, 13, 14, 16.5, 18.5, 20.5, 22.5],
        [100, 120, 130, 125, 120, 130, 100, 80, 70, 75, 85, 80],
        -33.9,
        "Cfa",
    ),
    "Greenland ice": ([-35] * 6 + [-12] * 6, [10] * 12, 72.0, "EF"),
}


@pytest.mark.parametrize("name", CASES)
def test_known_climates(name: str) -> None:
    tas, pr, lat, expected = CASES[name]
    assert classify(tas, pr, lat) == expected


def test_describe_and_errors() -> None:
    assert describe("Cfb") == "temperate oceanic"
    with pytest.raises(ValueError):
        classify([1.0] * 11, [1.0] * 12, 0)
