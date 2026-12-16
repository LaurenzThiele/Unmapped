"""Assemble the web client's puzzle files from the schedule, pool, clue manifests and cards."""

from __future__ import annotations

import json
import logging
import math
from collections.abc import Iterable
from typing import Any

import pandas as pd

from unmapped import paths
from unmapped.config import CLUE_TYPES, game_config
from unmapped.export.puzzles import (
    DATA_VERSION,
    answer_geometry,
    bbox,
    write_day,
    write_json,
    write_practice,
)
from unmapped.facts.card import build_card
from unmapped.geo import centroid_lonlat

log = logging.getLogger(__name__)

PRACTICE_CHUNK = 40
MIN_NAMES_PLACED = 2
MIN_ROAD_SEGMENTS = 5


class ExportError(RuntimeError):
    """Raised when a scheduled district has no usable clue set."""


def _undo_mojibake(s: str) -> str:
    """Re-decode text that was UTF-8 mis-read as Latin-1; genuine Latin-1 text is kept as is."""
    try:
        return s.encode("latin-1").decode("utf-8")
    except (UnicodeEncodeError, UnicodeDecodeError):
        return s  # not mojibake (e.g. a real "Å" in a Nordic name)


def fix_text(value: object) -> str | None:
    """Repair the source's occasional encoding damage and SHOUTING names.

    * UTF-8 read as Latin-1 ("RegiÃ³n" -> "Región"), a known artefact in some CGAZ records;
    * all-caps names ("PODGORIA") are title-cased.
    """
    if not isinstance(value, str) or not value.strip():
        return None
    s = value.strip()
    if any(ch in s for ch in "ÃÂÅÄ"):
        s = _undo_mojibake(s)
    if s.isupper() and len(s) > 3:
        s = s.title()
    return s


def load_manifest(uid: str) -> dict[str, Any] | None:
    from unmapped.clues.build import MANIFEST_DIR

    p = MANIFEST_DIR / f"{uid}.json"
    if not p.exists():
        return None
    m: dict[str, Any] = json.loads(p.read_text())
    if not all((paths.CLUES_OUT / m["assets"][c]).exists() for c in CLUE_TYPES):
        return None
    return m


def clue_problems(manifest: dict[str, Any] | None) -> list[str]:
    """Reasons a clue set is too weak to schedule (empty clues would be unfair)."""
    if manifest is None:
        return ["missing"]
    stats = manifest.get("stats", {})
    out = []
    if int(stats.get("names", {}).get("placed", 0)) < MIN_NAMES_PLACED:
        out.append("names")
    if int(stats.get("roads", {}).get("segments", 0)) < MIN_ROAD_SEGMENTS:
        out.append("roads")
    return out


def lights_percentiles(pool: pd.DataFrame) -> pd.Series:
    return pool.set_index("uid")["lights_mean"].rank(pct=True)


def round_payload(row: pd.Series, manifest: dict[str, Any], lights_pct: float) -> dict[str, Any]:
    card = build_card(row, manifest, lights_pct)
    for k in ("name", "region", "country", "main_place"):
        card[k] = fix_text(card.get(k))
    lon, lat = centroid_lonlat(row.geometry)
    return {
        "tier": int(row["tier"]),
        "par": int(row["par"]),
        "clues": [manifest["assets"][c] for c in CLUE_TYPES],
        "answer": {
            "rings": answer_geometry(row.geometry, float(row["area_km2"])),
            "bbox": bbox(row.geometry),
            "centre": [round(lon, 3), round(lat, 3)],
        },
        "card": card,
    }


def _rows(pool: pd.DataFrame, uids: Iterable[str]) -> list[pd.Series]:
    idx = pool.set_index("uid")
    out = []
    for uid in uids:
        r = idx.loc[uid]
        assert isinstance(r, pd.Series), f"duplicate uid {uid}"
        r = r.copy()
        r["uid"] = uid
        out.append(r)
    return out


def export_all(pool: pd.DataFrame, days: pd.DataFrame, practice: pd.DataFrame) -> dict[str, Any]:
    """Write ``web/public/puzzles``. Raises if any scheduled district lacks a clue set."""
    cfg = game_config()
    pct = lights_percentiles(pool)
    manifests: dict[str, dict[str, Any]] = {}
    missing = []
    for uid in pd.concat([days["uid"], practice["uid"]]).astype(str).unique():
        m = load_manifest(uid)
        if m is None or clue_problems(m):
            missing.append(uid)
        else:
            manifests[uid] = m
    if missing:
        raise ExportError(f"{len(missing)} scheduled districts lack a usable clue set")

    out_dir = paths.PUZZLES_OUT
    for sub in ("d", "p"):
        for f in (out_dir / sub).glob("*.json"):
            f.unlink()
    total_bytes = 0
    n_days = int(days["day"].max())
    for _, grp in days.sort_values(["day", "round"]).groupby("day", sort=True):
        rounds = [
            round_payload(r, manifests[r["uid"]], float(pct[r["uid"]]))
            for r in _rows(pool, grp["uid"].astype(str))
        ]
        total_bytes += write_day(int(grp["day"].iloc[0]), rounds)
    prac_uids = practice["uid"].astype(str).tolist()
    n_chunks = math.ceil(len(prac_uids) / PRACTICE_CHUNK)
    for k in range(n_chunks):
        chunk = prac_uids[k * PRACTICE_CHUNK : (k + 1) * PRACTICE_CHUNK]
        rounds = [
            round_payload(r, manifests[r["uid"]], float(pct[r["uid"]])) for r in _rows(pool, chunk)
        ]
        total_bytes += write_practice(k, rounds)
    index = {
        "v": DATA_VERSION,
        "launch": cfg.launch_date.isoformat(),
        "days": n_days,
        "practice_chunks": n_chunks,
        "clues": list(CLUE_TYPES),
    }
    total_bytes += write_json(out_dir / "index.json", index)
    log.info("exported %d days, %d practice chunks, %.1f MB", n_days, n_chunks, total_bytes / 1e6)
    return {**index, "bytes": total_bytes}


def prune_unused_assets(keep_uids: Iterable[str]) -> int:
    """Delete clue files in web/public/clues not referenced by the given districts."""
    keep: set[str] = set()
    for uid in keep_uids:
        m = load_manifest(uid)
        if m:
            keep.update(m["assets"].values())
    removed = 0
    for f in paths.CLUES_OUT.iterdir():
        if f.is_file() and f.name not in keep:
            f.unlink()
            removed += 1
    return removed
