# Unmapped v2: game design

A free daily game that trains the clues GeoGuessr players use to tell countries apart:
scripts, licence plates, road signs, road lines, driving side, bollards. A road trip of five
stops a day, each one teaching something you can use in your next GeoGuessr game.

v1 (guess an admin district from climate charts and land cover) was too hard and taught
nothing anyone could reuse. v2 is built around three rules:

1. **Every round is winnable.** You type a country and pick it from a list, with two tries,
   never pin a blank map. Every clue points to one country from its picture alone.
2. **Every round teaches.** Right or wrong, you get a tip card that explains the clue in
   one or two sentences and names the look-alikes.
3. **The wrong answers are the lesson.** The tip card names the countries people actually
   confuse (Czechia vs Slovakia, Thailand vs Cambodia, Norway vs Sweden) and how to tell them
   apart.

## 1. A round

1. A clue card: one illustration (a plate, a sign, a road from above, a street sign in a
   script, a bollard) with a short prompt ("Whose plate is this?").
2. A box to type the country, suggesting matches from all 232 inhabited countries and territories on
   the map (with aliases such as USA, UK, Holland), each with its flag.
3. Two tries. After a wrong first guess it says so and leaves one more. "I don't know" ends
   the round. There are no hints.
4. After answering: correct/wrong, the tip card ("How to spot it", "Don't confuse with"),
   a small world map with the country highlighted, and a link to the country's
   [Plonk It](https://www.plonkit.net) guide.

## 2. A day

- Five stops on a road, with a camper van at the current one, ordered by difficulty: easy, easy, medium, medium, hard.
- The same five clues for everyone on a given date (seeded by the date, so it works offline
  and needs no server).
- Score: 2 points right first time, 1 on the second try, 0 for a miss; best day 10.
- Share: `Unmapped #12: 8/10` and a row of 🟩 (first try) 🟨 (second try) 🟥 (missed).
- Streaks and stats are kept from v1.

## 3. Beyond the daily

- **Practice:** endless rounds, optionally filtered by clue type (plates, scripts, signs,
  roads) or continent.
- **Passport:** the achievements page. A country is stamped once every one of its clues has
  been answered right (latest answer right). Shows the stamps, a world map in stamp inks, the
  countries closest to a stamp, and every country with its clues and tips. Clues you got
  wrong come back sooner in practice (simple spaced repetition).

## 4. Clue types (first release)

| Type | Visual | Example |
|---|---|---|
| Script | street sign with a place name | Hungarian ő/ű in "Fő utca"; Ukrainian і ї є |
| Plate | licence plate drawing | Dutch long yellow plate; Portuguese yellow right-hand strip |
| Sign | road sign drawing | Japanese inverted-triangle stop sign; Mexican ALTO |
| Driving side | road from above with traffic | retired for now: the same picture fits every left-driving country |
| Road lines | road from above | mostly retired for now: several countries share each pattern |
| Bollard | roadside post drawing | Poland's red band wrapping round a white post |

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
