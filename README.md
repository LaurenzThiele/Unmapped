# Unmapped

[![CI](https://github.com/LaurenzThiele/Unmapped/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/LaurenzThiele/Unmapped/actions/workflows/ci.yml)
[![Deploy](https://github.com/LaurenzThiele/Unmapped/actions/workflows/deploy.yml/badge.svg)](https://github.com/LaurenzThiele/Unmapped/actions/workflows/deploy.yml)
[![Code: MIT](https://img.shields.io/badge/code-MIT-1f2a2e)](LICENSE)

**A daily GeoGuessr clue trainer.** Five roadside clues a day: the script on a street sign, a number plate, a road sign, the lines on the road. Type the country, with two tries. After each answer, a tip card teaches you how to spot that clue next time.

**Play: [laurenzthiele.github.io/Unmapped](https://laurenzthiele.github.io/Unmapped/)**

```
🌍 Unmapped #12 · 8/10
🟩🟩🟨🟩🟥
laurenzthiele.github.io/Unmapped
```

<p align="center">
<img src="docs/media/phone-round.png" width="260" alt="A clue and the box where you type the country">
<img src="docs/media/phone-tip.png" width="260" alt="The tip card after an answer">
<img src="docs/media/phone-summary.png" width="260" alt="The end-of-day summary">
</p>

## How it plays

| | |
|---|---|
| **Daily** | A road trip of five stops, the same for everyone, easy to hard; a new trip at local midnight. |
| **Answer** | Type the country and pick it from the list (any country on the map, with common aliases like USA or Holland). Two tries, no hints. |
| **Score** | 2 points right first time, 1 on the second try, 0 for a miss. The best day is 10. |
| **Learn** | How to spot it, what it gets confused with, the country on a map, and a link to the country's guide on [Plonk It](https://www.plonkit.net/). |
| **Practice** | Endless rounds, filtered by clue type. Clues you missed come back first. |
| **Passport** | A country is stamped once you have answered every one of its clues right. Each country lists its clues and their tips. |

The rules and content guidelines are in [docs/GAME_DESIGN.md](docs/GAME_DESIGN.md).

## How it is built

- **Content** lives in [`content/build_content.py`](content/build_content.py): each clue is a small spec (plate colours and strips, sign shape, the words on a street sign, road-line colours) plus a tip, a "don't confuse" line and three distractors. The script validates everything and writes `content/clues.json`.
- **Drawings** are SVG, made in the browser from those specs (`web/src/ui/visuals.ts`). Text in any script (Thai, Khmer, Hangul, Hebrew, Devanagari…) is shaped with HarfBuzz at build time and stored as outlines (`web/scripts/outline-text.mjs`), so every phone shows the same letters without downloading a dozen fonts.
- **The map** on the tip card is Natural Earth 1:50m, simplified and projected once (`scripts/world_map.py`).
- **The app** is Vite + TypeScript with no framework, no backend and no tracking. Progress lives in one versioned localStorage key.

## Run it locally

```bash
make setup      # npm ci
make content    # rebuild clues.json and the text outlines
make test       # unit tests
make e2e        # Playwright, phone and desktop
cd web && npm run dev
```

During `npm run dev`, `/Unmapped/gallery.html` shows every clue drawing on one page for review.

## Adding a clue

1. Add it to `CLUES` in `content/build_content.py`. Write the tip yourself and only include what you are sure of; the distractors must not also fit the clue.
2. `make content`, then check it in the gallery.
3. `make lint test` (the content test fails if anything is missing).

## Credits

Tips are written for Unmapped. Each country links to its guide on [Plonk It](https://www.plonkit.net/), the community GeoGuessr guide; no Plonk It text or images are copied. Map data: Natural Earth. Fonts: Noto (outlined), Bricolage Grotesque, Public Sans. Details in [docs/ATTRIBUTION.md](docs/ATTRIBUTION.md).

Version 1 of Unmapped was a district-guessing game built from open geodata; it lives in the git history (merge commit d1a1b9b on main).
