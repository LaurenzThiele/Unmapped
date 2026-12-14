# Direction C: Legend

**Idea:** the whole game is classification, so the land-cover legend becomes the interface. Each of the seven clues owns one class colour. The seven-cell strip is the game's spine: it is the clue progress on the play screen, the record of a round in the summary, and the "how it works" key on the home screen.

Chosen by the user on 14 Dec 2026, from `design/moodboards.html`.

## Decisions made while turning the board into a system

- **Share text stays the same.** The board suggested a clue-grid share string. The current one (one score square per round) is tested, documented in the rules and readable in any chat app, so it is unchanged. The clue grid appears visually in the summary instead.
- **Night-lights cell is night blue `#18244a`, not ink.** This is the first lit stop of the night-lights ramp. Ink would vanish in dark mode and would look like a disabled cell.
- **Fixing the colour-meaning clash (the board's main risk).**
  - Clue colours appear only on the strip cells and the small chip beside the clue title.
  - They never appear on buttons, scores or the map.
  - Score feedback keeps its own four-step scale, the same as the share squares.
- **Clue paper stays `#f3efe6` for now.** Climate, roads, place-name and shape SVGs bake in that background. They sit on a "clue tile" of the same colour, so a clue reads as a printed swatch placed on the page. Re-rendering the vector clues with a new paper is noted as a follow-up in `review.md`.
- **Fonts are self-hosted** in `web/public/fonts/web/` (files from Fontsource, OFL-1.1 licences alongside). Latin is preloaded; latin-ext loads only when a name needs it (unicode-range). No third-party requests.
  - Bricolage Grotesque (opsz + wght), latin about 78 KB.
  - Public Sans (wght), latin about 27 KB.

## Colour roles

| Role | Light | Dark | Note |
|---|---|---|---|
| `--bg` | `#f7f7f3` | `#141819` | page |
| `--surface` | `#ffffff` | `#1c2123` | cards, dialogs |
| `--raised` | `#ebebe5` | `#262c2f` | secondary buttons, fact cells, seg control |
| `--text` | `#15191b` | `#eceee8` | 16.9:1 / 14.8:1 |
| `--muted` | `#565d61` | `#a3abaf` | 6.4:1 on bg / 7.6:1 |
| `--line` | `#dedfd8` | `#30373a` | hairlines |
| `--action` | `#15191b` | `#eceee8` | primary button fill: ink, not a hue |
| `--action-text` | `#ffffff` | `#141819` | |
| `--focus` | `#3e78b2` | `#7fb0e0` | focus ring (water class) |
| `--good` / `--ok` / `--meh` / `--bad` | `#2e8a4a` `#e8c45a` `#e08a3c` `#c44034` | `#4fae6c` `#e8c45a` `#eb9a50` `#e0604f` | score scale = share squares |

### Clue colours (from `pipeline/src/unmapped/clues/style.py` `LANDCOVER_RGB` / `LIGHTS_STOPS`)

| Clue | Class | Colour | Text on it |
|---|---|---|---|
| Climate | water | `#3e78b2` | white |
| Land cover | tree cover | `#2e6e40` | white |
| Terrain | shrubland | `#96a050` | ink |
| Night lights | night ramp 0.18 | `#18244a` | white |
| Roads | built-up | `#c44034` | white |
| Place names | cropland | `#e8c45a` | ink |
| Shape | wetland | `#54a096` | ink |

The same values are used in both themes; in dark mode the cells get a 1px inner hairline so night blue doesn't vanish.

## Type

- **Display:** Bricolage Grotesque, weight 800, optical size follows the font size (`font-optical-sizing: auto`). Used for the hero, page titles, place name, total score and wordmark only.
- **Text:** Public Sans 400/600, plus tabular numerals for every score, cap and countdown.
- **Scale:** ratio 1.25 from 16 px: 12.8 · 16 · 20 · 25 · 31. Then a deliberate jump to the display size, `clamp(2.9rem, 12vw, 4.6rem)`.
- **Line height and tracking:**
  - display: line height 0.92, tracking −0.035em
  - headings: line height 1.1, tracking −0.02em
  - body: line height 1.5, tracking 0
- **No spaced caps anywhere.** Labels are sentence case and muted.

## Spacing, radius, elevation

- **Spacing:** 4 px base, with `--s1 4`, `--s2 8`, `--s3 12`, `--s4 16`, `--s5 24`, `--s6 40`, `--s7 64`.
  - inside a group: 8
  - between groups: 16–24
  - between sections: 40–64
- **Radius:** grows with size. Small cell 6, button and input 12, card 20, dialog 24. A card's inner tile radius = 20 − padding.
- **Elevation:** everything is flat, with hairlines only. Shadows go only on what floats: dialogs, the toast, and the map's confirm button.

## Motion

- Default 160 ms ease-out for state changes.
- **The one moment:** revealing a clue fills its strip cell with colour (a 220 ms scale-in from the left), then the clue image fades up (240 ms).
- The score counts up as before. No other choreography.
- Everything is off under `prefers-reduced-motion`.

## Components

- **Button:** min height 48, radius 12, weight 600. Variants:
  - primary: ink fill
  - secondary: `--raised` fill, no border
  - quiet: text only
  - States: hover darkens or lightens by 6%, active moves 1 px, disabled at 40% opacity, focus is a 3 px `--focus` ring.
- **Legend strip:** 7 equal cells, radius 8, gap 4.
  - Revealed: class colour plus the clue name (number only under 600 px).
  - Current: an ink ring.
  - Locked: `--raised` with the cost "−6".
- **Card:** `--surface`, hairline, radius 20, padding 16–24. Only the clue card, the result card and dialogs are cards.
- **Score tile:** a 72 px rounded square in the score colour with a big tabular number. Not rotated.

## Voice

1. Say what happens, with numbers: "Reveal terrain, −6 points", not "Need more help?".
2. Short sentences, no interpuncts. Use a comma or a new line instead.
3. Sentence case everywhere. No shouting labels.
4. Plain direction words ("south-west"), never emoji arrows.
