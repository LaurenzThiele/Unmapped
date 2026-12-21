# Unmapped

[![CI](https://github.com/LaurenzThiele/Unmapped/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/LaurenzThiele/Unmapped/actions/workflows/ci.yml)
[![Deploy](https://github.com/LaurenzThiele/Unmapped/actions/workflows/deploy.yml/badge.svg)](https://github.com/LaurenzThiele/Unmapped/actions/workflows/deploy.yml)
[![Code: MIT](https://img.shields.io/badge/code-MIT-1f2a2e)](LICENSE)

**A daily mystery country, solved from GeoGuessr clues.** Each day one country hides behind the clues GeoGuessr players look for: the Street View car, utility poles, bollards, number plates, road signs, road lines and the script on a street sign. You get one clue and five guesses. Every wrong guess tells you how far off you are and which way to head, and shows the next clue. Find it and the country is stamped in your passport.

**Play: [laurenzthiele.github.io/Unmapped](https://laurenzthiele.github.io/Unmapped/)**

```
Unmapped #5 🚐 3/5
🟥 ↘ 11,200 km
🟥 → 18,000 km
🟩
laurenzthiele.github.io/Unmapped
```

<p align="center">
<img src="docs/media/phone-round.png" width="260" alt="A licence plate clue, two wrong guesses with distance and direction, and the box to type the country">
<img src="docs/media/phone-summary.png" width="260" alt="The result: found in 3, with the guesses on a world map">
<img src="docs/media/phone-passport.png" width="260" alt="The passport with one stamp and the countries still to find">
</p>

## How it plays

| | |
|---|---|
| **Daily** | One mystery country a day, the same for everyone; a new one at local midnight. Every country with five clue types comes up once before any repeats, and its clues change on the next round. |
| **Guess** | Type a country and pick it from the list (any country on the map, with aliases like USA or Holland). Five guesses. |
| **Feedback** | A wrong guess shows the distance, an arrow towards the answer and how warm you are, then the next clue: roadside metas first, clues that spell out the answer last. No text hints: only clues. |
| **Share** | A spoiler-free result: one row per guess with its direction and distance. |
| **Learn** | After the day, every clue for the country with its tip card and a link to the country's guide on [Plonk It](https://www.plonkit.net/). |
| **Passport** | Each country you find gets a stamp. Its rank depends on the guesses you needed: Local (1), Insider (2), Explorer (3), Traveller (4), Tourist (5). Find it again in fewer and the stamp goes up. |
| **Practice** | Endless single clues, one guess each and no points, filtered by clue type. Practice earns badges, not stamps. Clues you missed come back first. |

The rules and content guidelines are in [docs/GAME_DESIGN.md](docs/GAME_DESIGN.md).

## How it is built

- **Content** lives in [`content/build_content.py`](content/build_content.py): each clue is a small spec (plate colours and strips, sign shape, the words on a street sign, road-line colours) plus a tip, a "don't confuse" line and three distractors. The script validates everything and writes `content/clues.json`.
- **Drawings** are SVG, made in the browser from those specs (`web/src/ui/visuals.ts`). Text in any script (Thai, Khmer, Hangul, Hebrew, Devanagari…) is shaped with HarfBuzz at build time and stored as outlines (`web/scripts/outline-text.mjs`), so every phone shows the same letters without downloading a dozen fonts.
- **The map** is Natural Earth 1:50m, simplified and projected once (`scripts/world_map.py`). Distances and directions come from `content/data/countries.json` (world-countries, ODbL 1.0; see [content/data/SOURCES.md](content/data/SOURCES.md)).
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

Tips are written for Unmapped. Each country links to its guide on [Plonk It](https://www.plonkit.net/), the community GeoGuessr guide; no Plonk It text or images are copied. Map data: Natural Earth. Country positions: world-countries (ODbL 1.0). Fonts: Noto (outlined), Bricolage Grotesque, Public Sans. Details in [docs/ATTRIBUTION.md](docs/ATTRIBUTION.md).

Version 1 of Unmapped was a district-guessing game built from open geodata; it lives in the git history (merge commit d1a1b9b on main).
