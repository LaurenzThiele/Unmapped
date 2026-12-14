# Unmapped: design brief

Scope: the web client in `web/` (home, play, round result, day summary, archive, discovered map, help/stats/settings dialogs). This is a redesign. Behaviour, routes, storage and tests stay as they are.

Screenshots of the current UI: `design/shots/before-*.png` (390 and 1440 px, light and dark, home and play).

## What it is

A free daily geography puzzle. Every day you get five real districts somewhere on Earth. You never see a map of them, only evidence: a climate chart, land cover, terrain, night lights, roads, place names in the local script, and finally the outline. You tap the globe where you think it is.

## Who it's for

- People who already play daily word and map games (Wordle, Worldle, Globle, Travle) and want something with more depth.
- Map people: GIS students, geography teachers, people who like reading satellite images.
- Portfolio readers: recruiters and GIS peers who open the repo and then the game.

What they want in the first ten seconds:
- **Players:** see that today's puzzle is waiting, roughly how long it takes, and press play.
- **Portfolio readers:** see that the clues are real rendered data, not stock art.

## Job of each page

| Page | Job |
|---|---|
| Home `#/` | Get the player into today's game in one tap. Show streak and the countdown. Second: practice, archive, discovered world. |
| Play `#/play` | The workbench. Read one clue at a time, decide whether to pay for another, place a guess on the globe. It must hold up on a 390 px phone with the map and clue sharing the screen. |
| Round result | Reward and teach: score, distance, direction, then the "about this place" card. |
| Day summary | Total, per-round squares, a share button. Spoiler-free. |
| Archive `#/archive` | Browse and replay past days. |
| Discovered `#/discovered` | Fog-of-war world map of the places you have found. The long-term collection. |
| Dialogs | Help/tutorial, stats, settings. Product UI: calm and plain. |

## What must stay

- **Name and wordmark:** "Unmapped", with the "Un" / "mapped" split. The split can be redrawn.
- **Clue images:** the seven clue renderers. Each clue's internal colours carry meaning, e.g. the land-cover legend and the night-light ramp. Chrome may frame clues but must not recolour them.
- **Map:** MapLibre globe with the Protomaps basemap. The basemap palette lives in `mapStyle.ts` and can be retuned to match the new direction.
- **No third-party requests at runtime.** Any web font must be self-hosted in `web/public/fonts`, with a licence that allows that (OFL).
- **Everything that works today:**
  - all routes and the hash router
  - localStorage format v2
  - share string format
  - e2e selectors (`.clue-card`, `.result`, `data-ready`, `.btn` roles)
  - keyboard and screen-reader behaviour
  - Lighthouse 100s
- **Light and dark:** both themes, plus "system".

## Content inventory (real, existing)

- **Tagline:** "Five mystery places a day. No map, only clues. Where on Earth are you?"
- **Rules copy:** in `dialogs.ts`. Cap table: 100 / 95 / 89 / 81 / 71 / 59 / 45. Multipliers ×1 ×1 ×2 ×3 ×3. Best day 1,000. Share squares: 80+, 50+, 20+, below 20.
- **Day number:** "#1" is 14 Dec 2026 (launch). Countdown to local midnight.
- **Clue names:** Climate, Land cover, Terrain, Night lights, Roads, Place names, Shape.
- **Round result facts:** name, region, country, people (approx.), area, and other card fields.
- **Data credits:** geoBoundaries, ERA5, ESA WorldCover, Copernicus DEM, VIIRS, OpenStreetMap, Protomaps, Natural Earth.
- **Real visual material:** the clue renders themselves, which are the strongest asset. There is also `docs/media/demo.gif` and the phone screenshots.

Gaps:
- No logo mark beyond the wordmark.
- No player testimonials or numbers. None will be invented.
- No photography. None is needed; the data is the imagery.

## Character

Evidence, field kit, nocturnal, measured, curious, earned. The game is reading instruments: a chart, a satellite pass at night, contour shading, a road net with no labels. It should feel like the moment of working out a place from traces.

## Category look (to stand apart from)

- **Worldle / Travle:** white or dark slate, a Wordle grid, a country silhouette in the middle, emoji arrows, system font.
- **Globle:** a big pastel globe on white, with a heat colour ramp.
- **GeoGuessr:** dark purple-navy, neon yellow and green, chunky gamer sans.

Shared tells:
- system sans
- emoji feedback
- one big centred card
- coloured-square share grid

## Audit of the current UI

**Works and should stay:**
- The layout logic: clue on the left and globe on the right on desktop, stacked on phone.
- The clue thumbnail strip as a progress record.
- The reveal button stating its cost ("−5 pts").
- The progress pips, and a clear max-points readout.
- The result card structure.
- Restraint in the dialogs.
- Accessibility work (real table, focus, tap sizes).

**Generic or "default" tells (from `slop-check.md`):**
- Warm cream paper with a serif wordmark and terracotta accent is the second-wave "editorial" default. It doesn't come from the project; it could be a recipe blog.
- Spaced-caps micro labels ("CASE #1" tab, "PEOPLE (APPROX.)", "AREA") and the case-file tab: a borrowed detective trope.
- Interpunct meta lines: "4 clues · par 3 (1 over par)", "New puzzle in … · rounds go from famous to obscure", "Ø 12.2 °C · Σ 1,057 mm".
- Emoji arrow for direction (↙️) and emoji squares inside the rules.
- **Rainbow difficulty bars** on the home card: five colours, green to red, compete with the accent. On the home screen the accent appears on the wordmark, tab, button and last bar.
- **Home hero:** a centred column with a big wordmark, a card and three equal outline buttons. It doesn't show a single clue, though the clues are the most interesting thing the project has.
- **Dark mode** is the light theme inverted to slate. It isn't designed as "night", even though night lights is a clue.

## Assumptions (user not asked; noted here)

- Scope is visual only. No game-rule changes.
- One web font family pair at most, self-hosted, to keep Lighthouse and the no-third-party rule.
- Mood boards may load Google Fonts for preview only. The game will not.
