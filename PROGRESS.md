# Progress

Read this first on (re)start. Updated after every meaningful step.

## Current phase
Phase 4 · All clue types, facts and scaling

## Phase status
| Phase | Status |
|---|---|
| 0 Scaffolding | done (CI to verify on GitHub) |
| 1 Game design + simulation | done |
| 2 District pool + features | done |
| 3 Clue vertical slice | done (all 7 clue types already in the slice) |
| 4 All clues, facts, scaling | in progress |
| 5 Scheduler | pending |
| 6 Web game core | pending |
| 7 Meta features | pending |
| 8 Art direction + polish | pending |
| 9 Deployment | pending |
| 10 Portfolio polish | pending |
| 11 Final audit | pending |

## Phase 0 · acceptance criteria
- [x] Folder structure (`pipeline/src/unmapped/*`, `config/`, `data/` gitignored, `web/`, `docs/`, `.github/workflows/`)
- [x] uv project, ruff, mypy, pytest, pre-commit, Makefile
- [x] MIT licence, attribution page, README skeleton, decision log
- [x] Vite + TS placeholder page, Vitest, Playwright smoke test (phone + desktop)
- [x] `make lint test` passes locally
- [ ] CI green on GitHub; deploy workflow ready

## Phase 1 · acceptance criteria
- [x] docs/GAME_DESIGN.md: rules, formulas, clue order/costs, ramp, share format, edge cases
- [x] Simulation of random / beginner / naive / expert players (`unmapped simulate`)
- [x] Parameters chosen and recorded: caps 100/95/89/81/71/59/45, half-score 2,500 km, power 2, 25 km full-score buffer → beginner ≈ 390, expert ≈ 730, random ≈ 27
- Self-review (designer): brief's starting values made the game punishing (expert < 450) → replaced. Lowest-loss grid point rejected because it removes the reward for precision.
- Self-review (engineering): Python and TS scoring share a reference-case table; banker's rounding matched in TS.

## Phase 2 · acceptance criteria
- [x] geoBoundaries CGAZ ADM2 (with CGAZ's own ADM1 substitution for 20 countries); disputed areas dropped → docs/qa/coverage.csv
- [x] Per district: equal-area area, antimeridian-safe centroid, GPW population (exactextract), neighbours (STRtree), fame
- [x] Global coarse layers (ERA5, GPW, VIIRS 6-month median, GEDTM30, WorldCover 2′ mosaic) + zonal features for 49,327 districts
- [x] Playable filter (50–120,000 km², ≥ 5,000 people, compact, valid) → 36,251 districts in 180 countries; 5 fame tiers
- [x] Distinctiveness (look-alikes > 1,500 km away in weighted feature space)
- [x] QA figures: docs/qa/pool_map.png, pool_distributions.png, pool_summary.md
- Self-review: found a CGAZ labelling error (central Moscow polygon named "Naro-Fominsky District") → `exclude_shape_ids` in config with reason.

## Phase 3 · acceptance criteria
- [x] 20 test districts on all continents render all 7 clue types (climate SVG, land-cover mosaic, terrain, night lights, roads, local-script names, silhouette)
- [x] Leak check (`unmapped leakcheck`): filenames, SVG metadata/text whitelist, country names in names clue, WebP metadata chunks, plain-text names in puzzles; unit tests prove each rule fires
- [x] Size: mean 85 KB per district (budget 120 KB); contact sheet docs/qa/contact_sheet_slice.jpg
- Self-review (designer): mosaic misaligned with outline (64 cells ∤ 480 px) → 60 cells; labels enlarged; silhouette got sea tint and dashed foreign districts; flat terrain needed more exaggeration.
- Self-review (GIS): all map clues in a district-centred LAEA frame; rasters read from COG overviews at matching resolution; antimeridian handled by unwrapping.

## Open issues
- Data hosts blocked by the sandbox network; substitutions recorded in docs/DECISIONS.md D2.

## Next step
Phase 4/5: schedule (365 days + practice), build all clue sets in parallel, cards, export, leak check.
