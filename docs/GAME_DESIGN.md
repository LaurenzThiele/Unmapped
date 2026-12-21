# Unmapped: game design

A free daily game that trains the clues GeoGuessr players use to tell countries apart:
the Street View camera car, utility poles, bollards, licence plates, road signs, road lines
and scripts. Each day one mystery country hides
behind five of its roadside clues.

v1 (guess an admin district from climate charts and land cover) was too hard and taught
nothing anyone could reuse. v2 (five single clues a day, two tries each) taught well but
played like flashcards. v3 keeps v2's clues and tips and turns the day into one puzzle with
a payoff:

1. **One country, step by step.** The day starts with the hardest clue. Each wrong guess
   reveals the next one, so the day gets easier the longer it runs.
2. **Every guess gets you closer.** A wrong guess shows the distance and direction to the
   mystery country, so even a wild first guess is useful.
3. **Every day teaches.** Afterwards every clue of the country is explained: how to spot it
   and what it gets confused with.
4. **The passport collects what you found.** Each country found gets a stamp, ranked by how
   few guesses it took.

## 1. A day

- One mystery country, the same for everyone on a given date, seeded by the date (works
  offline, no server). Every country with at least five clues comes up once per cycle before
  any repeats, and never twice within 30 days.
- Five guesses. Type a country and pick it from the list (all 232 inhabited countries and
  territories on the map, with aliases such as USA, UK, Holland, each with its flag).
- The clues come in order of how much they give away: roadside metas (bollards, poles,
  the camera car, scenery, road lines) first, then signs, plates and language, and a phone
  code, price or web ending last. A narrowing clue never comes first.
- A day shows one clue per type. A country can have alternates of a type (two plates,
  several language clues); they take turns, and a country with more types than guesses
  shows a different set of types each time it comes round, so a repeat is never the same day
  twice running. A miss shows:
  the distance (great-circle, between country centres), an arrow towards the answer
  (8 directions), a warmth bar, and the next clue. There are no text hints: the clues and
  the distance are the whole game.
- Earlier clues stay one tap away on the road at the top.
- Share: `Unmapped #12 🚐 3/5`, then one row per guess with a square, an arrow and the
  distance: 🟩 found, 🟨 within about 2,000 km, 🟥 further. Colour-blind set 🟦🟨⬛. The
  share text never names the country.
- Streaks count days played; stats show the guesses needed per day.

## 2. The passport

- A stamp for every country found as the daily mystery. Its ink and name show its rank:

  | Guesses | Rank |
  |---|---|
  | 1 | Local |
  | 2 | Insider |
  | 3 | Explorer |
  | 4 | Traveller |
  | 5 | Tourist |

- Finding the same country again in fewer guesses raises the rank; a stamp never goes down.
- A world map coloured in rank inks, a tally per rank, and the countries still to find by
  continent. A stamp opens the country's clues with their tips.

## 3. Practice

Endless single clues, one guess each and no points, optionally filtered by clue type. Clues you got wrong
come back sooner (simple spaced repetition). Practice does not stamp the passport.

## 4. Clue types (first release)

| Type | Visual | Example |
|---|---|---|
| Script | street sign with a place name | Hungarian ő/ű in "Fő utca"; Ukrainian і ї є |
| Plate | licence plate drawing | Dutch long yellow plate; Portuguese yellow right-hand strip |
| Sign | road sign drawing | Japanese inverted-triangle stop sign; Mexican ALTO |
| Driving side | road from above with traffic | retired for now: the same picture fits every left-driving country |
| Road lines | road from above | mostly retired for now: several countries share each pattern |
| Bollard | Commons photo of a roadside post | Poland's red band wrapping round a white post |
| Camera car | the edge of the Street View car seen from its own camera | a snorkel, a roof rack, tape or a follow car (the "car meta") |
| Pole | Commons photo of a utility pole | concrete poles with holes; striped sleeves at the foot of a pole |
| Scenery | Commons photo of a street or landscape | only where one named feature gives the country away: Bermuda's white stepped roofs, Faroese turf roofs |

All visuals are drawn as SVG from a small spec in the content file (colours, shape, text),
so they are consistent, tiny and free of licence questions. Script text is converted to
outlines at build time, so it renders the same on every device without shipping fonts.
Openly licensed photos (Wikimedia Commons) can be added per clue later, with credit.

## 5. Content and sources

- Clues live in `content/clues.json`: id, country, type, difficulty, visual spec, prompt,
  tip, look-alikes and distractors. A build step validates every entry and refuses one
  picture standing for two countries. Clues that fit another country equally well are kept
  out (`RETIRED` in `content/build_content.py`, each with its reason).
- Tips are written in our own words from widely known GeoGuessr knowledge. Each country
  links to its Plonk It guide for more. Plonk It's content is CC BY-NC-SA 4.0, but its site
  reserves automated collection by AI tools, so nothing from it is copied or scraped.
- Only clues we are confident about go in. A clue that is "usually" true says so in its tip.
