# Design brief · Unmapped v2 (clue trainer)

*Replaces the v1 brief (district game, 14 Dec). The v1 direction "Legend" is in `direction.md` until a new one is chosen.*

## What it is
A daily game that shows you one roadside clue at a time (a street sign, a number plate, a road sign, the lines on the road) and asks which country it's from. Every answer ends with a short tip on how to spot that clue.

## Who it's for
GeoGuessr players who want to get better at "meta" clues, and geography-curious people who like a daily puzzle. In the first ten seconds they want to know three things: what today's puzzle is, how long it takes (five rounds, about two minutes) and whether they'll learn something.

## The job of each page
| Page | Job |
|---|---|
| Home `#/` | Say what the game is, show today's state (not started, half done, finished) and start play. Point to practice and the clue book. |
| Round `#/play` | One clue, one question, four answers. Nothing else competes. |
| Tip card (inside the round) | Teach: how to spot it, what it's confused with, where the country is, and a link to Plonk It. |
| Summary | Score, share text, the five answers, a countdown to tomorrow. |
| Practice `#/practice[/type]` | Endless rounds with a filter by clue type. |
| Clue book `#/book` | Collection: what you've met, what to review. |
| Dialogs | How to play, stats, settings. |

## What must stay
- Every route, the storage format (v3), the share text format and the tests.
- The clue drawings: parametric SVG with outlined text. They are the product's own artwork, and new content should keep working unchanged.
- Name and wordmark "Unmapped" with the "Un" split. Its colour logic can change.
- Accessibility: colour-blind palette, dark mode, sound off by default, reduced motion.
- No accounts, no tracking, no ads.

## Content inventory
- **Real copy:** hero line "Spot the clue. Name the country.", rules (2 / 1 / 0 points, best day 10), 150 tips and confusion notes, type labels, share text "🌍 Unmapped #12 · 8/10".
- **Real images:** 150 clue drawings in six types: script signs, plates, signs, roads, driving side and a bollard. The drawings already have a look: flat fills, thick dark outlines, real sign colours (stop red #d1001f, warning yellow #ffd200, EU blue #0b3d91, plate yellow #f6c400).
- **Map:** Natural Earth countries for the tip card.
- **Gaps:** no logo mark or favicon for v2 (the current favicon is the v1 globe), no photos, no player numbers (it isn't launched; we must not invent any).

## Character
Roadside, learnable, quick, a bit nerdy, collected, daily, sunny rather than cosy.

The material of the subject is road furniture: retroreflective sheeting, enamel and aluminium signs on grey posts, number plates with a blue strip, paint on asphalt. The GeoGuessr culture is the habit of noticing these things and ticking them off.

## Category look (what to avoid looking like)
- **GeoGuessr:** deep purple-navy, neon green and yellow, glossy game chrome, gradients.
- **Daily geo games (Worldle, Flagle, Travle and their kin):** Wordle clones: a narrow centred column, dark grey, green and yellow squares, a top bar with icons, emoji in every corner.
- **Plonk It:** a white documentation site, a photo grid per country, flags everywhere.

The shared defaults are a narrow centred column, dark mode first, flags as the main visual and generic game chrome. Unmapped's chance to stand apart is its **drawings**: no other game draws the clues.

## Audit of the current v2 build (screens in `shots/v2-before/`)
Works and should stay:
- The round is focused: clue, question, four buttons, then the tip. The tip card's regional map reads well.
- The drawings are crisp and consistent, in every script.
- Fast, light, no layout shift; dark mode exists.

Generic or left over:
- **The home page shows no clue.** The hero is a big grotesque headline plus two equal cards, and the product's best asset is missing from the first screen. Logo swap: any daily quiz could use this home page.
- **The v1 identity is orphaned.** The "Legend" palette (`--c1`…`--c7`, seven land-cover colours) has no meaning in v2 and is unused. The ink-black primary button and off-white base are neutral defaults now.
- **On desktop the round is a narrow column** in a wide empty page; the tip card falls below the fold.
- **The clue sits on a grey-green panel** that belongs to no system.
- **Two cards for Practice and Clue book**, the same card style as the tip card and the book tiles, with one radius everywhere.
- **Spaced capital eyebrows** ("SCRIPTS & LANGUAGES", "HOW TO SPOT IT"): a template-chrome tell.
- **The option buttons rely on flag emoji,** which Windows shows as two letters.

## Assumptions
- The owner wants the same calm, ad-free feel, but more fun ("way too hard, not fun" was the v1 verdict): warmer, more playful, more of a collection.
- Light mode stays the default and dark mode the night version.
- Mobile first: most daily-game play happens on a phone.
