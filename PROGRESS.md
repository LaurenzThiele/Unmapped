# Progress

Read this first on (re)start. Updated after every meaningful step.

## Current phase
Phase 2 · District pool and features

## Phase status
| Phase | Status |
|---|---|
| 0 Scaffolding | done (CI to verify on GitHub) |
| 1 Game design + simulation | done |
| 2 District pool + features | in progress |
| 3 Clue vertical slice | pending |
| 4 All clues, facts, scaling | pending |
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

## Open issues
- Data hosts blocked by the sandbox network; substitutions recorded in docs/DECISIONS.md D2.

## Next step
Phase 2: build the district pool (CGAZ ADM2 + ADM1 fallback), population, global feature layers, fame, tiers, distinctiveness.
