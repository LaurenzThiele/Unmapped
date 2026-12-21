# Unmapped: design brief

**What it is:** a daily GeoGuessr trainer. One mystery country a day, found from the
clues GeoGuessr players use: bollards, poles, the camera car, plates, signs, road lines,
language, prices, phone codes and web endings.

**Who it's for:** GeoGuessr players who want to learn metas, not just guess. In the first
ten seconds they want today's clue and a box to type a country.

## Pages and their jobs

| Page | Job |
|---|---|
| Home `#/` | Today's state (not started, in progress, finished) and the way in. Points to the passport and practice. |
| Play `#/play` | One clue at a time, a guess box, distance and direction after each miss. Afterwards: the result, a share card and every clue with its tip. |
| Passport `#/passport` | Countries found, as stamps ranked by guesses; what is still to find; practice badges. |
| Practice `#/practice/<type>` | Endless single clues, one guess, no points, filtered by type. |
| Dialogs | How to play, statistics, settings. |

## What must stay

- The Ink & stamp look: Bricolage Grotesque for display, Public Sans for text, rank inks
  (gold, red, violet, blue, green), the red camper van on the clue road, the grid paper.
- Light and dark themes, the colour-blind share squares, sound off by default.
- Every clue is drawn or an openly licensed photo; tips are our own words with a link to Plonk It.

## Character

Field notebook, roadside, stamped, precise, unhurried.

## Content rules that shape the UI

- A day shows one clue per type, in order of how much the type gives away: roadside metas
  first, then signs, plates and language, then prices, phone codes and web endings.
- A clue that prints the country's name comes last. A narrowing clue never comes first.
