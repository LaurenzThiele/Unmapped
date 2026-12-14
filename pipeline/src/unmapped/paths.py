"""Canonical filesystem locations used by the pipeline."""

from __future__ import annotations

from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
CONFIG_DIR = ROOT / "config"
DATA = ROOT / "data"
RAW = DATA / "raw"
INTERIM = DATA / "interim"
CACHE = DATA / "cache"
DOCS = ROOT / "docs"
WEB = ROOT / "web"
WEB_PUBLIC = WEB / "public"
PUZZLES_OUT = WEB_PUBLIC / "puzzles"
CLUES_OUT = WEB_PUBLIC / "clues"
WEB_GENERATED = WEB / "src" / "generated"
QA_DIR = DOCS / "qa"


def ensure_dirs() -> None:
    for p in (RAW, INTERIM, CACHE, PUZZLES_OUT, CLUES_OUT, WEB_GENERATED, QA_DIR):
        p.mkdir(parents=True, exist_ok=True)
