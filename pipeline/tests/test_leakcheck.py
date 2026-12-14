from pathlib import Path

from PIL import Image

from unmapped.clues.climate import climate_svg
from unmapped.clues.leakcheck import check_puzzle_text, check_svg, check_webp, run
from unmapped.clues.render import save_webp

HASH = "0123456789abcdef0123"


def test_clean_climate_chart_passes(tmp_path: Path) -> None:
    p = tmp_path / f"{HASH}.svg"
    p.write_text(climate_svg([5.0] * 12, [50.0] * 12))
    assert check_svg(p, allow_names=False, country_names=["France"]) == []


def test_svg_metadata_and_text_are_caught(tmp_path: Path) -> None:
    p = tmp_path / f"{HASH}.svg"
    p.write_text(
        '<svg xmlns="http://www.w3.org/2000/svg"><title>Innsbruck</title>'
        '<text id="x">Innsbruck</text></svg>'
    )
    problems = check_svg(p, allow_names=False, country_names=[])
    assert any("title" in q for q in problems)
    assert any("attribute id" in q for q in problems)
    assert any("unexpected text" in q for q in problems)


def test_country_name_in_place_names_is_caught(tmp_path: Path) -> None:
    p = tmp_path / f"{HASH}.svg"
    p.write_text('<svg xmlns="http://www.w3.org/2000/svg"><text>Österreich</text></svg>')
    assert check_svg(p, allow_names=True, country_names=["Österreich"])
    assert not check_svg(p, allow_names=True, country_names=["Deutschland"])


def test_webp_metadata_is_caught(tmp_path: Path) -> None:
    img = Image.new("RGBA", (8, 8), (10, 20, 30, 255))
    dirty = tmp_path / "dirty.webp"
    exif = Image.Exif()
    exif[0x010E] = "Innsbruck"  # ImageDescription
    img.save(dirty, "WEBP", exif=exif.tobytes())
    assert check_webp(dirty)
    clean = tmp_path / "clean.webp"
    save_webp(img, clean, 70)
    assert check_webp(clean) == []


def test_plain_names_in_puzzles_and_bad_filenames(tmp_path: Path) -> None:
    puzzle = tmp_path / "1.json"
    puzzle.write_text('{"answer": "Innsbruck-Land"}')
    assert check_puzzle_text(puzzle, ["Innsbruck"])
    clues = tmp_path / "clues"
    clues.mkdir()
    (clues / "innsbruck_terrain.webp").write_bytes(b"RIFF\x04\x00\x00\x00WEBP")
    rep = run(clues, [puzzle], set(), set(), {"Innsbruck"})
    assert not rep.ok
    assert any("opaque hash" in p for p in rep.problems)


def test_puzzle_payload_must_be_ciphertext(tmp_path: Path) -> None:
    ok = tmp_path / "2.json"
    # a chance letter run inside base64 is not a readable name
    ok.write_text('{"n": 2, "v": 1, "p": "XqoOx/IiDA/36PDd"}')
    assert check_puzzle_text(ok, ["Iida"]) == []
    plain = tmp_path / "3.json"
    plain.write_text('{"n": 3, "v": 1, "p": "the answer is Iida"}')
    probs = check_puzzle_text(plain, ["Iida"])
    assert any("not base64" in p for p in probs)
    assert any("Iida" in p for p in probs)
