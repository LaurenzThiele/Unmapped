# Lighthouse (Phase 8)

Lighthouse 12, mobile form factor (simulated throttling), production build served by `vite preview`
under `/Unmapped/`, 2026-12-14.

| page | performance | accessibility | best practices | SEO |
|---|---|---|---|---|
| home `/Unmapped/` | 100 | 100 | 100 | 100 |
| game `/Unmapped/#/play` | 100 | 100 | 100 | 100 |

Notes: the MapLibre bundle (≈300 kB gzip) is split into its own chunk and only loaded by
screens that show a map, so the home screen ships ≈ 8 kB of gzipped JavaScript.
The first run flagged a table built from `div`s with `role="table"` (aria-required-children);
it is now a real `<table>`.

## After the "Legend" redesign (same day)

Re-run with the same setup after the redesign (`design/direction.md`): home and game are again 100 / 100 / 100 / 100.
The first run scored 99 for performance: the two web fonts were discovered only after the CSS loaded.
Preloading the two latin font files from `index.html` brought first contentful paint from 1.7 s to 1.0 s.
