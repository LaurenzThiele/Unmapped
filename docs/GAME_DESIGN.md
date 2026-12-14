# Unmapped · Game design

*Five mystery districts a day. Visual clues instead of a map. Tap the globe to guess.*

This document is the rule book. The numbers live in [`config/game.yaml`](../config/game.yaml) (single source of truth, exported to the web client) and were tuned with the simulation described below.

## 1. Core loop

1. Every day at **local midnight** a new puzzle unlocks. Puzzle number = days since launch (`launch_date`) + 1. Everybody worldwide gets the **same five districts** (admin level 2, or level 1 where a country has no level 2 in geoBoundaries).
2. A round starts with the **first clue free**. The player can reveal further clues one by one (each lowers the round's maximum score) or **tap the world map and confirm a guess at any time**.
3. One guess per round. The round result shows the distance, a direction arrow from the guess to the district, the true district on the map, points vs. par, and an **"About this place"** card.
4. After round five: the summary with the total out of 1,000 and a spoiler-free **share string**.

## 2. Clues (fixed order)

| # | Clue | What it shows | What it is meant to tell |
|---|---|---|---|
| 1 | **Climate chart** | 12 monthly mean temperatures (line) and precipitation totals (bars), ERA5 1991–2020, months always Jan→Dec | Hemisphere (season timing), latitude band, continentality, monsoon/Mediterranean regimes |
| 2 | **Land-cover mosaic** | ESA WorldCover classes inside the district, local equal-area projection, outside masked | Biome: desert, cropland, forest, wetland, urban share |
| 3 | **Terrain shading** | Hillshade + hypsometric tint, Copernicus DEM | Mountains, plains, coasts, valleys |
| 4 | **Night lights** | VIIRS radiance (6-month median), log-stretched | Settlement pattern and development level |
| 5 | **Road network** | OSM roads (no labels) inside the district | Grid vs. organic layouts, density, highways |
| 6 | **Place names** | The 3–6 largest OSM places, *local script only*, no translation, no country | Language and script, often the country |
| 7 | **Silhouette** | District outline with its neighbouring districts outlined (no labels), plus a scale bar | Shape recognition, coast and neighbour pattern |

The clue order runs from the vaguest (a climate) to the most specific (the shape). Climate is free so that every player can start reasoning immediately.

**Fairness rules** (enforced by the automated leak check, `unmapped leakcheck`):
- No text in any image except the local-script names on clue 6, axis units on clue 1 and the scale bar on clue 7.
- Images are north-up, the same size, stripped of metadata (WebP without EXIF/XMP, SVG without `<title>`/`<desc>`/`id`s).
- Asset filenames are opaque hashes; puzzle files store answers XOR-obfuscated and base64-encoded, never in plain text.
- Every map clue uses a **local Lambert azimuthal equal-area projection** centred on the district, so there is no Web Mercator distortion near the poles and areas are comparable.

## 3. Scoring

### 3.1 Round cap (clue cost)
After revealing *n* clues the round's maximum base score is:

| clues seen | 1 | 2 | 3 | 4 | 5 | 6 | 7 |
|---|---|---|---|---|---|---|---|
| cap | 100 | 95 | 89 | 81 | 71 | 59 | 45 |

The cost grows with each clue (5, 6, 8, 10, 12, 14 points) because later clues are much more informative.

### 3.2 Distance score
`d` = great-circle distance in km from the guess to the nearest point of the district boundary (0 if inside).

```
fraction(d) = 2 ^ -( max(0, d - 25) / 2500 ) ^ 2
base        = round(cap × fraction(d))
```

- **Full points** inside the district or within 25 km of it (fair to tiny and island districts, forgives tap imprecision on phones).
- **Half points at 2,525 km.** The squared exponent gives a plateau near the answer and a steep drop for wrong-continent guesses:

| distance | 0–25 km | 250 km | 500 km | 1,000 km | 2,000 km | 3,000 km | 5,000 km |
|---|---|---|---|---|---|---|---|
| fraction | 1.00 | 0.99 | 0.97 | 0.89 | 0.66 | 0.38 | 0.06 |

So "right country" (typically within 500 km) keeps ~97 % of the cap, "right region of the continent" ~70–90 %, a wrong continent almost nothing. The real decision in a round is *when to stop asking for clues*, which is what makes it a detective game rather than a pin-pointing test.

### 3.3 Round multipliers and total
Rounds are ordered from well known to obscure and weighted **×1, ×1, ×2, ×3, ×3**, so the maximum is 10 × 100 = **1,000**. Hard rounds matter most; a beginner who nails the two easy rounds still gets a respectable score.

### 3.4 Par
Each district has a **par**: the number of clues a strong player is expected to need, computed offline from the district's fame tier and its *distinctiveness* (how unlike it is to similar-looking districts elsewhere). Par is computed by running the "expert" model of §6 on that district and taking the clue count with the highest expected score. The round result shows "par 3 · you used 2".

## 4. Difficulty ramp

The district pool is ranked by a **fame score** (§7) and split into five tiers (1 = famous, 5 = obscure). Round *r* draws from:

| round | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| tiers | 1 | 1–2 | 2–3 | 3–4 | 4–5 |
| multiplier | ×1 | ×1 | ×2 | ×3 | ×3 |

## 5. Share string

```
🌍 Unmapped #42 · 812/1000
🟩🟩🟨🟥🟩
🔎 2·3·4·6·5 clues
laurenzthiele.github.io/Unmapped
```

Squares per round from the base score: 🟩 ≥ 80, 🟨 ≥ 50, 🟧 ≥ 20, 🟥 < 20 (colour-blind palette: 🟦 / 🟨 / 🟧 / ⬛). No distances or place names, so nothing is spoiled. Archive and practice games are labelled "(practice)".

## 6. Simulation and tuning (Phase 1)

`uv run unmapped simulate` plays thousands of synthetic days with four player models ([`pipeline/src/unmapped/sim/guessers.py`](../pipeline/src/unmapped/sim/guessers.py)):

- **random**: taps a uniformly random point on the globe after the first clue;
- **beginner**, **naive**, **expert**: a guess lands at a random bearing from the district, at an error distance drawn from a log-normal distribution (σ = 0.85) whose median shrinks with every clue and grows with the district's tier. The player chooses how many clues to reveal by comparing the expected score of stopping after each clue (soft-max, temperature 4 points), like a rational but imperfect person.

| median error (km), tier 3 | climate | +land cover | +terrain | +lights | +roads | +names | +silhouette |
|---|---|---|---|---|---|---|---|
| beginner | 5000 | 4200 | 3600 | 3000 | 2400 | 1300 | 800 |
| naive | 4000 | 3200 | 2600 | 2000 | 1500 | 800 | 450 |
| expert | 1800 | 1300 | 950 | 650 | 420 | 140 | 50 |

Tier factors on the median: 0.45, 0.7, 1.0, 1.3, 1.65 for tiers 1–5.

The grid search covered 4 cap schedules × 6 half-score distances × 4 exponents. Targets: beginner ≈ 400, naive ≈ 560, expert ≈ 800, random ≤ 120. Results (median day totals over 60 synthetic days; the chosen row re-run with 120 days gave beginner 390, naive 494, expert 732, random 27; full table in [`docs/qa/simulation_grid.json`](qa/simulation_grid.json)):

| caps | half km | power | beginner | naive | expert | random | expert clues/round |
|---|---|---|---|---|---|---|---|
| brief (100…20) | 1500 | 1 | 164 | 247 | 436 | 27 | 2.8 |
| lenient | 2500 | 1 | 340 | 450 | 646 | 96 | 3.2 |
| lenient | 3000 | 2.5 | 406 | 520 | 799 | 16 | 2.7 |
| **lenient (chosen)** | **2500** | **2** | **384** | **486** | **732** | **11** | **3.1** |

The brief's starting values (100→20 caps, exponential decay with a 1,000 km half distance) made the game far too punishing: even the expert model averaged under 450. The exponential tail also gave random taps too many points. The lowest-loss setting (half 3,000 km, power 2.5) was rejected on design grounds: it pays ≥ 88 % for anything within 1,500 km, so precision would stop mattering. The chosen setting is the best one that keeps a smooth, visible reward for getting closer.

![Simulated day totals](qa/simulation_totals.png)

The Phase 8 bot playtest runs the same models over the real 365-day schedule to flag outlier days.

## 7. District pool, fame and tiers

- Pool: geoBoundaries CGAZ ADM2 (ADM1 for countries without ADM2), keeping districts of **50–120,000 km²** with at least **5,000 people**, valid geometry, and a compact enough footprint for a clue image (multi-part districts spread over a bounding box much larger than their area are dropped).
- **Fame** combines: the best Natural Earth populated place inside the district (scale rank, capital status, world city), log population, and how well known the country is (Natural Earth label rank and population). Wikipedia sitelinks were the brief's preferred signal but Wikidata was not reachable from the build environment (see `docs/DECISIONS.md`).
- **Tiers**: fame quantiles: tier 1 = top 2.5 % (capitals, world cities), 2 = next 9.5 %, 3 = next 23 %, 4 = next 30 %, 5 = the remaining 35 %. Round 1 additionally favours the most famous tier-1 districts, so the opener is genuinely easy.
- **Distinctiveness**: each district gets a feature vector (12-month climate, elevation and relief, land-cover shares, night-light intensity) and is compared with its 10 most similar districts more than 1,500 km away. A large distance to those look-alikes means the clues point to one place.

## 8. Edge cases

| Case | Handling |
|---|---|
| **Giant districts** (Siberian, Saharan, Australian ADM2s) | Excluded above 120,000 km²: they would be trivially hit and their clues are blurry. |
| **Tiny districts** (city boroughs) | Excluded below 50 km²: 90 m terrain and 450 m night lights would be a few pixels. The 25 km full-score buffer also keeps small remaining districts fair. |
| **Islands and multi-part districts** | Distance is to the nearest part. Clues show all parts. Districts whose parts spread over a bounding box > 40× their area are excluded. |
| **Antimeridian** (Fiji, Chukotka, Aleutians) | Geometry is unwrapped to a continuous longitude range before computing centroids and projections; distances are great-circle; the web map draws the answer with wrapped coordinates. |
| **Polar districts** | Local equal-area projections avoid Mercator distortion; the guessing map is a globe projection at low zoom. |
| **Disputed areas** | CGAZ's harmonised boundaries are used; the card names the country as geoBoundaries does. |
| **Duplicate names** | Answers carry a stable ID; the card shows "District, Region, Country". |
| **Day changes during play** | The puzzle is fixed when the game starts; a finished day shows a countdown to the next one. |
| **After the schedule ends** | The site shows the archive; an Action warns maintainers 60 days before. |
| **Thin clue sets** (few OSM roads or place names) | Such districts are excluded and the schedule rebuilt until every scheduled district has full clues (`unmapped repair`, docs/DECISIONS.md D7). |
