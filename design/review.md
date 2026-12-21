# UI and UX review, 21 Dec 2026

Every screen was captured at 390 px and 1440 px, in light and dark: home, how to play, play
(start, autocomplete, after a miss, result), statistics, settings, passport, a passport
country, practice and its answer. There were no console errors before or after.

## Bugs found and fixed

1. **The day opened with its own name.** Costa Rica's first clue was a plate saying
   COSTA RICA, because the order by type (D29) put plates before language clues. The content
   build now marks the 27 clues whose picture prints the country's name, in English or the
   local language. A day shows them last and never opens with one (D31).
2. **Five identical maps.** The result page and a passport country listed every clue with
   the same world map under its tip, which made the result page about 5,000 px tall on a
   phone. These lists now leave the map out; practice keeps it, where it is the only map.
3. **Practice filters cut off on desktop.** The type chips scrolled sideways with no
   scrollbar, so Poles, Bollards and Scenery were hidden past the edge. From 720 px the chips
   wrap onto a second line.
4. **The same practice run for everyone.** The practice pick was seeded only by the number
   of clues played, so every new player got the same clues in the same order. The seed now
   includes a random salt per visit.
5. **Old wording.** Settings still said "Trips" (the five-stop format); the README and game
   design still said practice gives two tries.

## Cleanup

- Practice points and two tries: `points()`, `GAME.points`, `GAME.tries`, the stored
  `points` field on an answer, and the round's unused `label` and `answered` options.
- `countUp` and `prefersReducedMotion`, which nothing used.
- 39 CSS rules for screens that no longer exist (clue book, trip summary, scores, notices),
  about 210 lines.
- The v1 and v2 design explorations (`fun.html`, `modes.html`, `palettes.html`), their
  screenshots and the v1 direction and section notes. They are in git history;
  `moodboards.html` stays because the decisions log refers to it.

## Kept on purpose

- Storage migrations from v1 to v5 and the `legacy` flag on old days: saved games from
  earlier formats still load.
- The `drive` clue type: its clues are retired, but saved practice history can still point
  at them.
- Dev tools (skip to the next mystery) on the live site, until launch (`GAME.dev_tools`).

## Still open

- Vanuatu's day opens with a place-name clue, which is easy. A licence plate would be
  harder, but its design is not confirmed yet.
- The passport lists every alternate clue for a country, which is long for countries with
  several language clues. Grouping alternates by type would shorten it.
