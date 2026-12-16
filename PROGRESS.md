# Progress

Read this first on (re)start. Updated after every meaningful step.

## Current phase
Phase 11 done: clean-clone audit passed, CI green, v1.0.0 tagged, PR open

## Phase status
| Phase | Status |
|---|---|
| 0 Scaffolding | done |
| 1 Game design + simulation | done |
| 2 District pool + features | done |
| 3 Clue vertical slice | done (all 7 clue types already in the slice) |
| 4 All clues, facts, scaling | done: 2,145 clue sets, 104 KB per district, leak check PASS |
| 5 Scheduler | done: 365 days + 320 practice, repair settled (510 weak districts excluded) |
| 6 Web game core | done (e2e 10/10 on phone + desktop with the real export) |
| 7 Meta features | done (stats, streak, archive, practice, discovered map, settings, tutorial, storage v2 + migrations) |
| 8 Art direction + polish | done; redesigned ("Legend", design/), Lighthouse 100x4 after redesign |
| 9 Deployment | workflows done (deploy, schedule-runway); Pages must be enabled manually |
| 10 Portfolio polish | done: README numbers filled, demo GIF + phone shots re-recorded |
| 11 Final audit | done: fresh clone 252 MB; lint, 86 py + 41 web tests, build, e2e 10/10 all pass; CI green |

## Phase 0 · acceptance criteria
- [x] Folder structure (`pipeline/src/unmapped/*`, `config/`, `data/` gitignored, `web/`, `docs/`, `.github/workflows/`)
- [x] uv project, ruff, mypy, pytest, pre-commit, Makefile
- [x] MIT licence, attribution page, README skeleton, decision log
- [x] Vite + TS placeholder page, Vitest, Playwright smoke test (phone + desktop)
- [x] `make lint test` passes locally
- [x] CI green on GitHub; deploy workflow ready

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

## Next step (resume here)
Done. Remaining for the owner: enable GitHub Pages (Settings → Pages → Source: GitHub Actions) and merge the PR into main.
Optional follow-up: re-render the vector clues with the redesign palette (design/review.md, known gaps).

---

# Version 2 · GeoGuessr clue trainer (2026-12-16)

- [x] Design doc (docs/GAME_DESIGN.md), owner choices: spot-the-clue rounds, rebuild in this repo
- [x] Content: 150 clues for 69 countries (56 scripts, 45 plates, 17 signs, 17 driving side, 8 road lines, 1 bollard), validated at build
- [x] Renderers: plates, signs, street-name signs, road lines, bollards; HarfBuzz outlines for 11 font families
- [x] UI: daily rounds with hint, tip card with regional map and Plonk It link, summary and share, practice with type filter and review weighting, clue book, stats by clue type
- [x] Tests: 33 unit tests, 8 Playwright runs (phone and desktop)
- [x] More content: 150 clues; new sign shapes (rectangles, bilingual yield), plate frames and bars, Lao, Tibetan and Arabic fonts
- [ ] Later: bollards and utility poles (only where sure), more road lines
- [ ] Optional: Commons photos for road signs

## Next step (resume here)
Owner review of the v2 PR.
