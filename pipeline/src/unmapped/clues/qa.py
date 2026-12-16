"""Contact sheets: every clue of several districts side by side, screenshotted with Playwright.

SVG clues use browser text rendering (complex scripts for the place-names clue), so the
sheet is an HTML page rendered by the same Chromium engine players use.
"""

from __future__ import annotations

import html
import json
import subprocess
from pathlib import Path

import pandas as pd

from unmapped import paths
from unmapped.clues.build import MANIFEST_DIR
from unmapped.config import CLUE_TYPES

SCREENSHOT_JS = """
const { chromium } = require(process.argv[2]);
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({
    viewport: { width: 1500, height: 900 }, deviceScaleFactor: 1 });
  await page.goto('file://' + process.argv[3]);
  await page.waitForLoadState('networkidle');
  await page.screenshot({ path: process.argv[4], fullPage: true, type: 'jpeg', quality: 82 });
  await browser.close();
})();
"""


def sheet_html(rows: pd.DataFrame, clue_dir: Path, label: bool = True) -> str:
    cells = []
    for _, r in rows.iterrows():
        mf = MANIFEST_DIR / f"{r['uid']}.json"
        if not mf.exists():
            continue
        m = json.loads(mf.read_text())
        imgs = "".join(
            f'<img src="{(clue_dir / m["assets"][c]).as_posix()}" title="{c}">' for c in CLUE_TYPES
        )
        cap = (
            f"{html.escape(str(r['name']))}, {html.escape(str(r['country']))} · tier {r['tier']} · "
            f"{r['area_km2']:,.0f} km² · {m['total_kb']} KB"
            if label
            else ""
        )
        cells.append(
            f'<div class="row"><div class="cap">{cap}</div><div class="imgs">{imgs}</div></div>'
        )
    return (
        "<!doctype html><meta charset='utf-8'><style>"
        "body{background:#e9e4d8;font:13px system-ui;margin:12px}"
        ".row{margin-bottom:10px}.cap{color:#1f2a2e;margin:2px 0}"
        ".imgs{display:grid;grid-template-columns:repeat(7,200px);gap:6px}"
        "img{width:200px;height:200px;background:#f3efe6;border-radius:6px}"
        "</style>" + "".join(cells)
    )


def contact_sheet(rows: pd.DataFrame, out_png: Path, clue_dir: Path | None = None) -> Path:
    clue_dir = clue_dir or paths.CLUES_OUT
    out_png.parent.mkdir(parents=True, exist_ok=True)
    page = out_png.with_suffix(".html")
    page.write_text(sheet_html(rows, clue_dir), encoding="utf-8")
    script = paths.CACHE / "screenshot.cjs"
    script.parent.mkdir(parents=True, exist_ok=True)
    script.write_text(SCREENSHOT_JS)
    pw = paths.WEB / "node_modules" / "playwright"
    if not pw.exists():
        pw = paths.WEB / "node_modules" / "@playwright" / "test"
    subprocess.run(
        ["node", str(script), str(pw), str(page.resolve()), str(out_png.resolve())], check=True
    )
    page.unlink()
    return out_png
