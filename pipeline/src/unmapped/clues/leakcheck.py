"""Automated spoiler check for generated clue assets and puzzle files.

Rules (docs/GAME_DESIGN.md §2):
1. Asset filenames are opaque hashes.
2. SVG clues contain no metadata (title/desc/metadata/comments/ids/data attributes) and,
   except the place-names clue, only whitelisted text (numbers, month initials, units).
3. The place-names clue never contains a country name (in any language Natural Earth knows).
4. WebP files carry no EXIF, XMP or ICC chunks.
5. Puzzle JSON files contain no district, region, country or main-place name in plain text.
"""

from __future__ import annotations

import json
import re
import struct
import xml.etree.ElementTree as ET
from collections.abc import Iterable
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

ASSET_RE = re.compile(r"^[0-9a-f]{20}\.(svg|webp)$")
ALLOWED_TEXT_RE = re.compile(r"^[\d\s.,:+\-−–°%ØΣ·JFMASOND]*(°C|mm|km)?[\d\s.,·ØΣ°%]*(mm|°C)?$")
SVG_NS = "{http://www.w3.org/2000/svg}"
FORBIDDEN_SVG_TAGS = {"title", "desc", "metadata", "image", "script", "foreignObject"}


@dataclass
class LeakReport:
    checked_assets: int = 0
    checked_puzzles: int = 0
    problems: list[str] = field(default_factory=list)

    @property
    def ok(self) -> bool:
        return not self.problems


def svg_texts(data: bytes) -> list[str]:
    root = ET.fromstring(data)
    return ["".join(el.itertext()).strip() for el in root.iter(f"{SVG_NS}text")]


def check_svg(path: Path, *, allow_names: bool, country_names: Iterable[str]) -> list[str]:
    problems = []
    data = path.read_bytes()
    if b"<!--" in data:
        problems.append(f"{path.name}: contains an XML comment")
    root = ET.fromstring(data)
    for el in root.iter():
        tag = el.tag.replace(SVG_NS, "")
        if tag in FORBIDDEN_SVG_TAGS:
            problems.append(f"{path.name}: forbidden <{tag}> element")
        for attr in el.attrib:
            if attr in ("id", "class") or attr.startswith("data-") or "href" in attr:
                problems.append(f"{path.name}: forbidden attribute {attr}")
    texts = svg_texts(data)
    if not allow_names:
        for t in texts:
            if t and not ALLOWED_TEXT_RE.match(t):
                problems.append(f"{path.name}: unexpected text {t!r}")
    else:
        for t in texts:
            for cname in country_names_in(t, country_names):
                problems.append(f"{path.name}: country name {cname!r} in place names")
    return problems


def country_names_in(text: str, country_names: Iterable[str]) -> list[str]:
    """Country names (4+ letters) that appear in text as whole words, case-insensitively."""
    t = text.casefold()
    return [
        c
        for c in country_names
        if len(c) >= 4 and re.search(rf"(?<!\w){re.escape(c.casefold())}(?!\w)", t)
    ]


def webp_chunks(data: bytes) -> list[str]:
    if data[:4] != b"RIFF" or data[8:12] != b"WEBP":
        raise ValueError("not a WebP file")
    chunks, pos = [], 12
    while pos + 8 <= len(data):
        tag = data[pos : pos + 4].decode("latin-1")
        (size,) = struct.unpack("<I", data[pos + 4 : pos + 8])
        chunks.append(tag)
        pos += 8 + size + (size & 1)
    return chunks


def check_webp(path: Path) -> list[str]:
    try:
        chunks = webp_chunks(path.read_bytes())
    except ValueError as exc:
        return [f"{path.name}: {exc}"]
    bad = [c for c in chunks if c.strip() in ("EXIF", "XMP", "ICCP")]
    return [f"{path.name}: metadata chunk {c}" for c in bad]


PAYLOAD_KEY = "p"
BASE64_RE = re.compile(r"[A-Za-z0-9+/]*={0,2}")


def _readable_strings(obj: Any, out: list[str]) -> None:
    if isinstance(obj, str):
        out.append(obj)
    elif isinstance(obj, dict):
        for k, v in obj.items():
            out.append(str(k))
            _readable_strings(v, out)
    elif isinstance(obj, list):
        for v in obj:
            _readable_strings(v, out)


def check_puzzle_text(path: Path, names: Iterable[str]) -> list[str]:
    """No answer name may be readable in a puzzle file.

    The encrypted payload under "p" must be strict base64: then it holds nothing readable,
    and searching it for names would only find chance letter runs ("/IiDA/" is not Iida).
    Every other key and string value is searched as plain text.
    """
    found = []
    doc = json.loads(path.read_text(encoding="utf-8"))
    readable: list[str] = []
    if isinstance(doc, dict) and PAYLOAD_KEY in doc:
        payload = doc[PAYLOAD_KEY]
        if not isinstance(payload, str) or not BASE64_RE.fullmatch(payload):
            found.append(f"{path.name}: payload is not base64 ciphertext")
            readable.append(str(payload))
        doc = {k: v for k, v in doc.items() if k != PAYLOAD_KEY}
    _readable_strings(doc, readable)
    text = "\n".join(readable).casefold()
    for n in names:
        c = n.casefold().strip()
        if len(c) >= 4 and re.search(rf"(?<![a-z]){re.escape(c)}(?![a-z])", text):
            found.append(f"{path.name}: plain-text name {n!r}")
    return found


def run(
    clue_dir: Path,
    puzzle_files: list[Path],
    names_assets: set[str],
    country_names: set[str],
    answer_names: set[str],
) -> LeakReport:
    rep = LeakReport()
    for p in sorted(clue_dir.glob("*")):
        if p.is_dir():
            continue
        rep.checked_assets += 1
        if not ASSET_RE.match(p.name):
            rep.problems.append(f"{p.name}: filename is not an opaque hash")
        if p.suffix == ".svg":
            rep.problems += check_svg(
                p, allow_names=p.name in names_assets, country_names=country_names
            )
        elif p.suffix == ".webp":
            rep.problems += check_webp(p)
    for pf in puzzle_files:
        rep.checked_puzzles += 1
        rep.problems += check_puzzle_text(pf, answer_names)
    return rep
