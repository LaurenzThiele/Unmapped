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
