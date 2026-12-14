# Unmapped

[![CI](https://github.com/LaurenzThiele/Unmapped/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/LaurenzThiele/Unmapped/actions/workflows/ci.yml)
[![Deploy](https://github.com/LaurenzThiele/Unmapped/actions/workflows/deploy.yml/badge.svg)](https://github.com/LaurenzThiele/Unmapped/actions/workflows/deploy.yml)
![Lighthouse](https://img.shields.io/badge/Lighthouse-100%20%C2%B7%20100%20%C2%B7%20100%20%C2%B7%20100-3f8f5a)
![Python coverage](https://img.shields.io/badge/python%20coverage-64%25-2e6b6b)
![Web coverage](https://img.shields.io/badge/web%20logic%20coverage-94%25-2e6b6b)
[![Code: MIT](https://img.shields.io/badge/code-MIT-1f2a2e)](LICENSE)

**A daily geography detective game.** Five mystery districts a day, ordered from famous to obscure. There is no map of the place, only clues built from open geodata: a climate chart, a land-cover mosaic, terrain, night lights, roads, local place names and finally the shape. Reveal as few as you dare, tap the globe, and share a spoiler-free score.

**Play: [laurenzthiele.github.io/Unmapped](https://laurenzthiele.github.io/Unmapped/)**

![Playing a round of Unmapped](docs/media/demo.gif)

<sub>The demo and screenshots use test districts that are not part of the daily schedule, so they spoil nothing.</sub>

```
🌍 Unmapped #42 · 812/1000
🟩🟩🟨🟥🟩
🔎 2·3·4·6·5 clues
laurenzthiele.github.io/Unmapped
```

Unmapped is also a GIS portfolio piece: every clue is rendered by a reproducible Python pipeline from global open datasets (a pool of 36,250 second-level districts in 180 countries, of which 2,145 in 178 countries are rendered for 365 scheduled days and practice), and the game is a static site with no backend, no login, no ads and no tracking.

---

## Contents
- [How it plays](#how-it-plays)
- [How it is built](#how-it-is-built)
- [GIS techniques](#gis-techniques)
- [Design decisions](#design-decisions)
- [Run it locally](#run-it-locally)
- [Data sources and licences](#data-sources-and-licences)
- [Limitations](#limitations)
- [Roadmap](#roadmap)
- [Optional upgrades](#optional-upgrades)

## How it plays

| | |
|---|---|
| **Daily** | The same five districts for everyone; a new puzzle at local midnight. Puzzle number = days since launch. |
| **Clues** | Climate (free) → land cover → terrain → night lights → roads → place names → shape. Each extra clue lowers the round's maximum: 100, 95, 89, 81, 71, 59, 45. |
| **Score** | Full points inside the district or within 25 km; then `2^-((d−25)/2500)²` of the cap, with *d* the great-circle distance to the district's boundary. Rounds count ×1 ×1 ×2 ×3 ×3, so the best day is 1,000. |
| **Learn** | After each guess: the district on the globe, distance and direction, points vs. **par** (the clue count a strong player would need), and a card about the place. |
| **Meta** | Streaks, statistics and histogram, a fog-of-war "discovered world" map, the archive, practice mode, dark mode, a colour-blind palette, km/miles, optional sound, a first-visit tutorial. All stored locally with versioned migrations. |

The full rule book, the tuning simulation and the edge cases are in [docs/GAME_DESIGN.md](docs/GAME_DESIGN.md).

<p align="center">
<img src="docs/media/phone-round.png" width="260" alt="A clue on a phone">
<img src="docs/media/phone-result.png" width="260" alt="A round result with the fact card">
<img src="docs/media/phone-summary.png" width="260" alt="The end-of-day summary">
</p>

## How it is built

```mermaid
flowchart LR
  subgraph Sources["Open data (read remotely, cached)"]
    GB[geoBoundaries CGAZ<br/>ADM2 / ADM1]
    ERA[ERA5 climatology]
    GPW[GPW population]
    VI[VIIRS night lights]
    DEM[Copernicus DEM<br/>GEDTM30]
    WC[ESA WorldCover]
    OSM[OpenStreetMap<br/>Protomaps PMTiles]
    NE[Natural Earth]
  end
  subgraph Pipeline["Python pipeline (uv, seeded)"]
    D[districts<br/>areas, centroids,<br/>neighbours]
    F[zonal features<br/>exactextract]
    P[pool: filter, fame,<br/>tiers, distinctiveness]
    S[schedule<br/>365 days + practice]
    C[clue renderer<br/>local LAEA frames]
    Q[leak check, repair,<br/>bot playtest]
    X[export: encoded<br/>puzzles + cards]
  end
  subgraph Web["Static site (Vite + TS)"]
    G[game client<br/>MapLibre globe]
    LS[(localStorage<br/>versioned)]
  end
  GB --> D --> F --> P --> S --> C --> Q --> X --> G
  ERA & GPW & VI & DEM & WC --> F
  NE --> P
  DEM & WC & VI & OSM --> C
  OSM --> G
  G <--> LS
  X -->|GitHub Pages| G
```

- **Pipeline:** Python 3.12, geopandas, rasterio/GDAL (`/vsicurl/` COG reads), exactextract, xarray, shapely 2 (STRtree), pyproj, Pillow, matplotlib, typer, pydantic. Lint: ruff + mypy (strict defs). Tests: pytest. See [docs/PIPELINE.md](docs/PIPELINE.md).
- **Web:** TypeScript, Vite, MapLibre GL 5 (globe projection), PMTiles; no UI framework. Tests: Vitest (unit) and Playwright (a full day on phone and desktop viewports).
- **CI/CD:** GitHub Actions runs lint, unit tests, the build and e2e on every push; `main` deploys to GitHub Pages; a weekly job opens an issue when fewer than 60 scheduled days remain.

## GIS techniques

- **Local equal-area projections.** Each district gets its own Lambert azimuthal equal-area frame centred on it, so shapes and areas are faithful at any latitude: no Web Mercator inflation of Greenland or Siberia.
- **Antimeridian handling.** Geometries that straddle ±180° (Fiji, Chukotka, the Aleutians) are unwrapped to a continuous longitude range for centroids, projections, rendering and scoring. Answers are stored unwrapped and tested at λ and λ+360 on the client.
- **Great-circle scoring to the boundary.** The client computes the distance from the guess to the nearest point of the district polygon on the sphere (cross-track distance to each edge), not to a centroid, so large districts are not penalised.
- **Cloud-native raster access.** WorldCover, Copernicus DEM, GEDTM30 and VIIRS are read as Cloud-Optimised GeoTIFFs over HTTP. The pipeline picks the overview that matches each clue's ground resolution, so a district costs kilobytes, not gigabytes.
- **Vector tiles as an OSM extract service.** Roads and place names come from the Protomaps planet PMTiles (135 GB), read tile by tile with HTTP range requests at a zoom chosen from the district's size.
- **Zonal statistics.** Area-weighted (exactextract) climate, population, elevation, light and land-cover shares for all 49,000 ADM2 units feed the fame model, the distinctiveness metric and the fact cards.
- **Distinctiveness.** Each district's standardised feature vector is compared with its ten nearest look-alikes *more than 1,500 km away* (cKDTree); far-from-everything districts get a lower par.
- **Temporal compositing.** The night-light clue is the per-pixel median of six monthly VIIRS composites, which removes fires, clouds and stray light, with a latitude-dependent noise floor for the high north.
- **Cartographic consistency.** One palette, outline weight, resolution (480 px) and scale-bar logic across all 7 clue types; WebP and SVG stripped of metadata.
- **QA as code.** The automated leak check, size budgets, the repair loop for thin OSM coverage, a bot playtest over the real schedule, pool maps and contact sheets ([docs/qa](docs/qa)).

## Design decisions

The design brief's priorities and how they were met. The full log with alternatives is in [docs/DECISIONS.md](docs/DECISIONS.md).

- **Partial credit everywhere.** A smooth, squared-exponential decay with a 25 km full-score buffer. The brief's harsher curve was simulated and rejected: experts averaged under 450/1000 ([GAME_DESIGN §6](docs/GAME_DESIGN.md#6-simulation-and-tuning-phase-1)).
- **The real decision is when to stop.** Clue costs grow (5, 6, 8, 10, 12, 14), and par tells you how a strong player would have played.
- **A ramp you can feel.** Five fame tiers. Round 1 favours household names, round 5 the obscure. The bot playtest confirms mean round scores fall monotonically.
- **Fair clues.** Spoilers are machine-checked; districts with thin OSM coverage are rescheduled rather than served half-empty.
- **No invented facts.** Cards are templated from the pipeline's own numbers and link out to Wikipedia and OSM.
- **No tracking, really.** The basemap, fonts and data are all self-hosted; the game makes no third-party requests.

## Run it locally

Requirements: [uv](https://docs.astral.sh/uv/) and Node 22.

```bash
git clone https://github.com/LaurenzThiele/Unmapped.git
cd Unmapped
make setup                    # uv sync + npm ci
make lint test                # ruff, mypy, eslint, tsc, pytest, vitest
npm --prefix web run dev      # http://localhost:5173/Unmapped/
make e2e                      # Playwright: a full day on phone + desktop
```

The puzzle files and clue images are committed, so the game runs without the pipeline. To rebuild the data (a few hours cold), run `make pipeline`; see [docs/PIPELINE.md](docs/PIPELINE.md).

**Deploying:** pushes to `main` deploy with `actions/deploy-pages`. On a fresh fork, enable Pages once under *Settings → Pages → Source: GitHub Actions*.

## Data sources and licences

Code is MIT. Data and derived assets keep their sources' licences; see [docs/ATTRIBUTION.md](docs/ATTRIBUTION.md).

| Data | Licence |
|---|---|
| geoBoundaries CGAZ (Runfola et al. 2020) | CC BY 4.0 |
| ERA5 monthly climatology 1991–2020 via World Bank CCKP | CC BY 4.0 / Copernicus licence |
| GPW v4 rev11 population via World Bank CCKP | CC BY 4.0 |
| VIIRS DNB monthly composites, World Bank *Light Every Night* | CC BY 4.0 |
| Copernicus DEM GLO-90; GEDTM30 (OpenGeoHub) | Copernicus DEM licence; CC BY 4.0 |
| ESA WorldCover 2021 v200 | CC BY 4.0 |
| OpenStreetMap via Protomaps v4 | ODbL 1.0 |
| Natural Earth | public domain |
| Noto Sans glyphs | SIL OFL 1.1 |

## Limitations

- **Admin units are not comparable across countries.** ADM2 means a US county, a French arrondissement or a Chinese county; CGAZ itself falls back to ADM1 for 20 countries. The size filter (50–120,000 km²) and the 25 km buffer soften but do not remove this.
- **Boundary simplification and label errors.** CGAZ is simplified for global use, and a few polygons carry wrong names (two reviewed exclusions so far, D6).
- **OSM completeness varies.** Road and name clues are richer in Europe than in parts of Africa or Central Asia; thin districts are rescheduled, which in turn under-samples poorly mapped regions.
- **Coarse population.** GPW at 0.25° (~28 km) only supports rounded "about" figures for small districts.
- **Fame has a global-North bias.** Natural Earth's place ranking and country familiarity favour well-mapped, well-known places, so a "famous" tier 1 district in Europe is easier than one elsewhere.
- **No backend.** There are no global leaderboards or cross-device sync; progress lives in one browser.
- **Answers are only lightly obfuscated.** A determined player can decode tomorrow's puzzle from the static files. This is a social game, not a competition.
- **Data substitutions.** The build environment could not reach several of the originally intended hosts; see Optional upgrades.

## Roadmap

- **Leaderboards** via a tiny serverless function storing only puzzle number, score and an anonymous id.
- **Rarity scoring:** bonus points for districts that few players located.
- **Duels:** share a link to play the same five districts head to head.
- **More clues:** soundscapes, sun path, time zone, river network, a building-footprint texture.
- **Localisation** of the UI and fact cards, and local-language names on the result card.

## Optional upgrades

These were the intended sources; the build environment's network policy blocked them, so documented substitutes are used ([DECISIONS D2](docs/DECISIONS.md)).

| Intended | Used instead |
|---|---|
| geoBoundaries API (per-country ADM2) | geoBoundaries CGAZ GeoPackages from the project's GitHub release |
| WorldClim 2.1 climatology | ERA5 1991–2020 climatology (World Bank CCKP) |
| GHSL population grid | GPW v4 rev11 at 0.25° (World Bank CCKP) |
| EOG annual VIIRS night lights (VNL v2) | median of 6 VIIRS monthly composites (World Bank) |
| Overpass / Geofabrik OSM extracts | Protomaps v4 planet PMTiles via HTTP range requests |
| Wikidata sitelinks for fame; Wikipedia extracts for cards | Natural Earth place ranks + population; templated cards with Wikipedia links |

---

Made by Laurenz Thiele. Map data © OpenStreetMap contributors.
