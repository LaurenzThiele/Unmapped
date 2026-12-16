"""Write the static puzzle files consumed by the web client.

Layout under ``web/public/puzzles``:
* ``index.json``: launch date, number of days, practice chunk count, data version;
* ``d/{n}.json``: day *n* (1-based) as ``{"n": n, "v": 1, "p": "<encoded>"}``;
* ``p/{k}.json``: practice chunk *k* with the same encoding.

``p`` is the JSON payload XOR-ed with a key derived from the file's number and then
base64-encoded. This is obfuscation, not security: it keeps answers out of plain
sight (view-source, search engines, accidental spoilers), nothing more.
"""

from __future__ import annotations

import base64
import hashlib
import json
from pathlib import Path
from typing import Any

import numpy as np
from shapely.geometry import Polygon
from shapely.geometry.base import BaseGeometry

from unmapped import paths
from unmapped.geo import unwrap

DATA_VERSION = 1


def _key(label: str) -> bytes:
    return hashlib.sha256(f"unmapped:{label}".encode()).digest()


def encode(payload: Any, label: str) -> str:
    raw = json.dumps(payload, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    key = _key(label)
    xored = bytes(b ^ key[i % len(key)] for i, b in enumerate(raw))
    return base64.b64encode(xored).decode("ascii")


def decode(blob: str, label: str) -> Any:
    data = base64.b64decode(blob)
    key = _key(label)
    raw = bytes(b ^ key[i % len(key)] for i, b in enumerate(data))
    return json.loads(raw.decode("utf-8"))


def answer_geometry(geom: BaseGeometry, area_km2: float) -> list[list[list[float]]]:
    """Simplified polygons as [[ring as flat lon,lat list, ...], ...] with 4-decimal precision.

    Longitudes are unwrapped (may exceed 180) for districts that cross the antimeridian.
    """
    tol = float(np.clip(np.sqrt(area_km2) / 2500, 0.0015, 0.02))
    g = unwrap(geom).simplify(tol, preserve_topology=True)
    polys = [g] if isinstance(g, Polygon) else list(getattr(g, "geoms", []))
    polys = [p for p in polys if isinstance(p, Polygon) and not p.is_empty]
    total = sum(p.area for p in polys) or 1.0
    keep = [p for p in polys if p.area / total >= 0.004] or polys[:1]
    out = []
    for p in keep:
        rings = []
        for ring in [p.exterior, *p.interiors]:
            coords = np.round(np.asarray(ring.coords)[:-1], 4)
            if len(coords) >= 3:
                rings.append(coords.flatten().tolist())
        out.append(rings)
    return out


def bbox(geom: BaseGeometry) -> list[float]:
    return [round(v, 3) for v in unwrap(geom).bounds]


def write_json(path: Path, obj: Any) -> int:
    path.parent.mkdir(parents=True, exist_ok=True)
    data = json.dumps(obj, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    path.write_bytes(data)
    return len(data)


def write_day(n: int, rounds: list[dict[str, Any]]) -> int:
    return write_json(
        paths.PUZZLES_OUT / "d" / f"{n}.json",
        {"n": n, "v": DATA_VERSION, "p": encode({"rounds": rounds}, f"d{n}")},
    )


def write_practice(k: int, rounds: list[dict[str, Any]]) -> int:
    return write_json(
        paths.PUZZLES_OUT / "p" / f"{k}.json",
        {"k": k, "v": DATA_VERSION, "p": encode({"rounds": rounds}, f"p{k}")},
    )
