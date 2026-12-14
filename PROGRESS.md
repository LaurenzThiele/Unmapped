# Progress

Read this first on (re)start. Updated after every meaningful step.

## Current phase
Phase 0 · Repository scaffolding

## Phase status
| Phase | Status |
|---|---|
| 0 Scaffolding | in progress |
| 1 Game design + simulation | pending |
| 2 District pool + features | pending |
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

## Open issues
- Data hosts blocked by the sandbox network; substitutions recorded in docs/DECISIONS.md D2.

## Next step
Commit and push Phase 0, then Phase 1 (GAME_DESIGN.md + scoring simulation).
