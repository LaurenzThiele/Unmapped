# Data pipeline

Everything the game serves is produced by one reproducible Python pipeline (`pipeline/src/unmapped`, CLI `unmapped`). It is seeded (`config/pipeline.yaml: seed`), downloads are cached under `data/raw` and `data/cache` (gitignored), and every source URL is listed in `config/pipeline.yaml`.

```bash
make setup          # uv sync + npm ci
make pipeline       # = uv run unmapped all  (a few hours cold, minutes when cached)
```

Or step by step:

| Step | Command | Output |
|---|---|---|
| Boundaries | `unmapped districts` | `data/interim/districts.parquet`: geoBoundaries CGAZ ADM2 (ADM1 where a country has no ADM2), stable ids, equal-area areas, antimeridian-safe centroids |
| Global layers | `unmapped globals` | `data/interim/global/*.tif`: ERA5 climatology, GPW population, VIIRS 6-month median, GEDTM30 DEM, WorldCover 2′ class mosaic |
| Pool | `unmapped pool` | `data/interim/pool.parquet` and `docs/qa/pool_*`: zonal statistics (exactextract), neighbours, playable filter, fame, tiers, distinctiveness |
| Schedule | `unmapped schedule` | `data/interim/schedule.parquet` (365 × 5) and `practice.parquet` (320) |
| Clues | `unmapped clues --workers 8` | `web/public/clues/<hash>.{svg,webp}` and one manifest per district in `data/interim/clues/` |
| Repair | `unmapped repair` | excludes districts with thin clues, reschedules and renders until stable |
| Export | `unmapped export` | `web/public/puzzles/{index.json, d/<n>.json, p/<k>.json}` |
| Basemap | `unmapped basemap` | `web/public/basemap/world.pmtiles` (Protomaps v4, zoom 0–5) |
| Leak check | `unmapped leakcheck` | `docs/qa/leakcheck.md`; non-zero exit on any spoiler |
| Playtest | `unmapped playtest` | `docs/qa/playtest.md`: simulated players over the real schedule |
| Scoring | `unmapped simulate`, `unmapped scoring-cases`, `unmapped game-config` | tuning grid, shared Python/TS test cases, web config |

## How each clue is made

All map clues share one frame per district: a **Lambert azimuthal equal-area projection centred on the district** (`clues/frame.py`), square, north-up, with the district filling ~89 % of the width. Districts that cross ±180° are unwrapped to a continuous longitude range first.

| Clue | Source | Technique |
|---|---|---|
| Climate | ERA5 1991–2020 monthly means | area-weighted zonal mean (exactextract); SVG chart with fixed axes conventions |
| Land cover | ESA WorldCover 10 m | read from COG overviews at the frame's resolution, warped to the frame with mode resampling onto a 60 × 60 mosaic grid, masked by the district |
| Terrain | Copernicus GLO-90 (GEDTM30 fallback) | bilinear warp, hillshade with resolution-dependent vertical exaggeration, absolute hypsometric tint |
| Night lights | VIIRS DNB monthly, 6 months of 2024 | per-pixel median (removes fires and clouds), latitude-dependent noise floor, log stretch |
| Roads | OSM via Protomaps PMTiles | vector tiles fetched by HTTP range request at a zoom chosen for the district size, decoded, projected, drawn with a hierarchy of line weights |
| Place names | OSM `place` features, local `name` tag | ranked by population and tile rank, collision-avoiding label placement, local script only |
| Shape | geoBoundaries CGAZ | district plus its neighbours (STRtree), other countries shaded, sea tinted, scale bar |

Raster sources are read as Cloud-Optimised GeoTIFFs through GDAL's `/vsicurl/`, choosing the overview that matches the output resolution, so a district needs a few hundred kilobytes of downloads, not gigabytes.

## Spoiler safety

`unmapped leakcheck` scans every asset and puzzle file:

1. asset filenames are opaque hashes (`sha256("unmapped-v1:" + uid + clue)[:20]`);
2. SVGs contain no `<title>`, `<desc>`, metadata, ids, comments or links, and outside the place-names clue only whitelisted text (digits, month initials, units);
3. the place-names clue never contains a country name in any language Natural Earth knows;
4. WebP files carry no EXIF/XMP/ICC chunks;
5. puzzle JSON contains no district, region, country or main-place name in plain text (answers are XOR-obfuscated and base64-encoded).

## Size budget

Clue assets average under 120 KB per district (checked per build; see the manifest totals). The whole site, including the 15 MB basemap, is well under 300 MB; the deploy workflow fails if `web/dist` exceeds it.

## Maintaining the schedule

The schedule covers 365 days from `launch_date`. A weekly Action (`schedule-runway.yml`) opens an issue when fewer than 60 days remain. To extend: raise `schedule.days` in `config/pipeline.yaml`, run `make pipeline`, and commit `web/public/puzzles` and `web/public/clues`. Days already published stay identical, because the schedule is seeded and built day by day.
