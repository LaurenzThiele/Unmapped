# Decision log

Each entry: date, decision, alternatives considered, reason. Newest last.

## 2026-12-14 · D1 · Work branch
- **Decision:** Develop on `build/v1` as the brief asks; the session's own branch `claude/hopeful-dirac-r5rzhd` is kept in sync with it. `main` is created with a single bootstrap commit so the final pull request has a base.
- **Alternatives:** commit everything straight to `main`.
- **Reason:** The repository was empty, so a PR needs a base branch; history stays reviewable.

## 2026-12-14 · D2 · Network-restricted build environment → data source substitutions
The build sandbox only reaches GitHub, package registries, `*.amazonaws.com` and `*.googleapis.com`. Blocked: geoboundaries.org API, WorldClim (ucdavis.edu), GHSL (jrc.ec.europa.eu), EOG (mines.edu), Overpass, Geofabrik, Wikidata, Wikipedia, Natural Earth CDN, Protomaps build server.

| Brief asks for | Used instead | Licence | Why |
|---|---|---|---|
| geoBoundaries ADM2 via API | geoBoundaries **CGAZ** ADM0/1/2 GeoPackages via `media.githubusercontent.com` (the project's own GitHub LFS release) | CC BY 4.0 | Same data, harmonised disputed areas, one file instead of 200 |
| WorldClim 2.1 monthly | **ERA5** 0.25° monthly climatology 1991–2020 (tas, pr) from the World Bank Climate Change Knowledge Portal bucket `wbg-cckp` | CC BY 4.0 (CCKP), ERA5 under the Copernicus licence | WorldClim host blocked; ERA5 is a reanalysis with global land and sea coverage |
| GHSL population grid | **GPW v4 rev11** population count (0.25°, 2020, SSP2 harmonised) from the same `wbg-cckp` bucket | CC BY 4.0 | GHSL host blocked; 0.25° is coarse, so population is shown rounded and labelled "about" |
| VIIRS annual VNL (EOG) | **VIIRS DNB monthly composites** (NOAA-20, stray-light corrected) from the World Bank *Light Every Night* bucket `globalnightlight`; the clue uses the per-pixel median of 6 months (2024) to suppress fires and clouds | CC BY 4.0 | EOG needs a login and is blocked |
| OSM via Overpass / Geofabrik | **Protomaps v4 OpenStreetMap PMTiles** on Source Cooperative (S3), read tile-by-tile with HTTP range requests | ODbL (© OpenStreetMap contributors) | Overpass/Geofabrik blocked; vector tiles already carry roads and places with local-script `name` |
| Wikidata/Wikipedia sitelinks (fame) | **Natural Earth** populated places (`scalerank`, capitals, `pop_max`) + GPW population + OSM place ranks | Public domain / ODbL | Wikidata blocked. Card links go to Wikipedia via Wikidata IDs where known, else a Wikipedia search URL |
| Copernicus DEM GLO-90 | Copernicus DEM GLO-90 on AWS (as asked); **GEDTM30** (OpenGeoHub, Source Cooperative) for the global coarse feature layer and as fallback where GLO-90 tiles are missing | Copernicus DEM licence / CC BY 4.0 | One global COG with overviews makes a world-wide terrain feature layer cheap |
| ESA WorldCover | ESA WorldCover 2021 v200 on AWS (as asked), read from COG overviews | CC BY 4.0 | — |
| Protomaps basemap build server | Low-zoom extract of the same Protomaps v4 PMTiles | ODbL | — |

The originals are listed under "Optional upgrades" in the README.

## 2026-12-14 · D3 · Scoring parameters
- **Decision:** clue caps 100/95/89/81/71/59/45; distance fraction `2^-((max(0,d-25)/2500)^2)`.
- **Alternatives:** the brief's 100→20 caps with exponential decay (half at ~1,000 km); the grid's lowest-loss point (half 3,000 km, power 2.5).
- **Reason:** simulation showed the brief's values give experts < 450/1000; the lowest-loss point pays ≥ 88 % for anything within 1,500 km, which removes the reward for precision. See docs/GAME_DESIGN.md §6.

## 2026-12-14 · D4 · GitHub Pages enablement
- **Decision:** ship `.github/workflows/deploy.yml` (actions/deploy-pages) and document enabling Pages ("Settings → Pages → Source: GitHub Actions") as the one manual step.
- **Reason:** the GitHub API path for Pages settings is not permitted from the build environment.
