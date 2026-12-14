# Review: "Legend" redesign

Screenshots:
- **Before:** `design/shots/before-*`
- **After:** `design/shots/after-{home,homedone,play,result,summary}-{390,1440}-{light,dark}.png`, taken from a full five-round game on the production build.

## What changed

**Tokens and type**
- New colour roles for light and dark, with dark designed on its own (`#141819` base, surfaces lighten as they rise).
- The primary action colour is ink, not a hue.
- The seven clue colours come from the pipeline's land-cover and night-light palettes.
- Bricolage Grotesque and Public Sans are self-hosted with preload. No serif, no spaced caps.

**Home**
- Big three-beat headline: "Five places. Seven clues. No map."
- A plain "today" block: day number, date, multipliers, Play, countdown. Once you've played, it shows your real 5×7 grid of clues opened.
- The seven-clue key: a horizontal strip on phones, and a tall map-style legend with real costs (free, −5 … −14 pts) on wide screens.
- Gone: the case-file tab and the rainbow difficulty bars.

**Play**
- The clue thumbnails became the legend strip. Revealed clues are coloured cells (name on wide screens, number on phones). Locked cells show their cost.
- Revealing fills the new cell (220 ms), then the clue fades up. This is the one choreographed moment.
- The clue title carries its colour chip.
- Pips, map pin and confirm button are ink. The district answer is red, as in the shape clue.

**Result**
- Square score tile, not rotated.
- Plain-words direction ("it lies north-west of your guess") replaces the emoji arrow.
- A mini strip of the clues used.
- Facts in a hairline grid with sentence-case labels; the district level moved to its own muted line.

**Summary**
- Bigger total number.
- Rows divided by hairlines, each with a score-colour bar and a mini clue strip.
- The share text is unchanged.

**Assets**
- New favicon (the seven-colour legend on ink).
- New OG image (headline and the seven clue cells).
- Globe palettes retuned to the new neutrals.
- `theme-color` updated.

## Critique

1. **Logo swap.** Put a competitor's name on it and the seven-colour clue legend still only makes sense for this game. It shows the real clue order and costs, and its colours are the clue data's own. It passes.
2. **Defaults (slop check)**
   - Interpunct meta lines: removed from the UI copy. They stay in the share text, which must not change.
   - Spaced caps: none left.
   - Emoji arrows: removed. Emoji squares remain only where they are the literal share text, in the rules and the share preview.
   - Cream-serif-terracotta: gone.
   - Three equal outline buttons: now secondary fills, laid out 2 + 1 on phones and 3 across on wide screens.
3. **Hierarchy.**
   - Home: the headline first, then Play (the only ink-filled block), then the key.
   - Play: the clue image is the largest thing. The strip ranks second and doesn't compete with the image, which uses its own colours.
   - Accent count on each screen: the primary button, plus the clue colours in exactly one component.
4. **Rhythm.**
   - Home alternates big type, a plain block, a coloured strip, then buttons. No structure repeats back to back.
   - Wide home uses an asymmetric two-column layout.
5. **Copy.**
   - Cut: "Map · guess" became "Map"; "(−5 pts)" became "−5 pts".
   - "Continue · round 2 of 5" became "Continue with round 2 of 5".
   - "Opening today's case file…" became "Loading the puzzle…".
6. **Basics**
   - No console errors in any screenshot run.
   - Text contrast checked against direction.md.
   - Focus ring is 3 px water blue.
   - Tap targets are at least 44 px; strip cells are 44 px tall.
   - Reduced motion turns off every animation and delay.

## Fixed during review

- **Round 1:**
  - "Your discovered world" wrapped inside a 140 px cell.
  - The clue key was cramped at 390 px.
  - "Reveal night lights −8 pts" wrapped awkwardly; " pts" is now dropped under 420 px.
- **Round 2:**
  - The wide-screen home had no subject, just a lonely column. It now uses two columns with the tall clue legend.
- **Performance:**
  - Lighthouse performance dropped to 99 because the fonts were discovered late.
  - Self-hosting them from `public/` with preload brought FCP from 1.7 s to 1.0 s.
  - Back to 100/100/100/100 on home and game.

## Checks

| Check | Result |
|---|---|
| `npm run lint` | clean |
| Vitest | 41/41 passed |
| Playwright e2e | 10/10 passed (phone and desktop) |
| Lighthouse mobile | 100 / 100 / 100 / 100 on home and game |

**How e2e was run.** The suite pins the clock to day 2, and the local data is the one-day demo export. For this run a temporary day-2 file (day 1 re-encoded under its own label) was added. It was removed afterwards; the data in `web/public/puzzles` is gitignored.

**Test changes.** Three e2e assertions now follow the new markup and copy:
- `.day-no` = "#2" instead of `.folder-tab` = "Case #2"
- the headline text
- "Continue with round 2 of 5"

## Known gaps and follow-ups

- **Clue paper.** The vector clues (climate, roads, place names, shape) bake in the old paper `#f3efe6` and ink `#1f2a2e`. They sit on a matching "clue tile", which looks deliberate in light mode but bright in dark mode.
  - **Follow-up:** once the running clue build finishes, set `style.PAPER` and `INK` in the pipeline to new values and re-render the vector clues only.
- **README media.** `docs/media/demo.gif` and the phone screenshots show the old design. Re-record them with `web/scripts/record-demo.cjs` when the real export lands.
- **Headless pin glitch.** One full-page headless screenshot in dark mode didn't paint the answer pin, though the DOM, its computed styles and a second capture show it rendered. Worth a glance on a real phone.
