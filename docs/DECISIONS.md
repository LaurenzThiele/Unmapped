# Decision log

Each entry: date, decision, alternatives considered, reason. Newest last.

## 2026-12-14 · D1 · Work branch
- **Decision:** Develop on `build/v1` as the brief asks; the session's own branch `claude/hopeful-dirac-r5rzhd` is kept in sync with it. `main` is created with a single bootstrap commit so the final pull request has a base.
- **Alternatives:** commit everything straight to `main`.
- **Reason:** The repository was empty, so a PR needs a base branch; history stays reviewable.

## 2026-12-14 · D2 · Network-restricted build environment → data source substitutions
The build sandbox only reaches GitHub, package registries, `*.amazonaws.com` and `*.googleapis.com`. Blocked: geoboundaries.org API, WorldClim (ucdavis.edu), GHSL (jrc.ec.europa.eu), EOG (mines.edu), Overpass, Geofabrik, Wikidata, Wikipedia, Natural Earth CDN, Protomaps build server.

| Brief asks for | Used instead | Licence | Why |
|---|---|---|---|
| geoBoundaries ADM2 via API | geoBoundaries **CGAZ** ADM0/1/2 GeoPackages via `media.githubusercontent.com` (the project's own GitHub LFS release) | CC BY 4.0 | Same data, harmonised disputed areas, one file instead of 200 |
| WorldClim 2.1 monthly | **ERA5** 0.25° monthly climatology 1991–2020 (tas, pr) from the World Bank Climate Change Knowledge Portal bucket `wbg-cckp` | CC BY 4.0 (CCKP), ERA5 under the Copernicus licence | WorldClim host blocked; ERA5 is a reanalysis with global land and sea coverage |
| GHSL population grid | **GPW v4 rev11** population count (0.25°, 2020, SSP2 harmonised) from the same `wbg-cckp` bucket | CC BY 4.0 | GHSL host blocked; 0.25° is coarse, so population is shown rounded and labelled "about" |
| VIIRS annual VNL (EOG) | **VIIRS DNB monthly composites** (NOAA-20, stray-light corrected) from the World Bank *Light Every Night* bucket `globalnightlight`; the clue uses the per-pixel median of 6 months (2024) to suppress fires and clouds | CC BY 4.0 | EOG needs a login and is blocked |
| OSM via Overpass / Geofabrik | **Protomaps v4 OpenStreetMap PMTiles** on Source Cooperative (S3), read tile-by-tile with HTTP range requests | ODbL (© OpenStreetMap contributors) | Overpass/Geofabrik blocked; vector tiles already carry roads and places with local-script `name` |
| Wikidata/Wikipedia sitelinks (fame) | **Natural Earth** populated places (`scalerank`, capitals, `pop_max`) + GPW population + OSM place ranks | Public domain / ODbL | Wikidata blocked. Card links go to Wikipedia via Wikidata IDs where known, else a Wikipedia search URL |
| Copernicus DEM GLO-90 | Copernicus DEM GLO-90 on AWS (as asked); **GEDTM30** (OpenGeoHub, Source Cooperative) for the global coarse feature layer and as fallback where GLO-90 tiles are missing | Copernicus DEM licence / CC BY 4.0 | One global COG with overviews makes a world-wide terrain feature layer cheap |
| ESA WorldCover | ESA WorldCover 2021 v200 on AWS (as asked), read from COG overviews | CC BY 4.0 | — |
| Protomaps basemap build server | Low-zoom extract of the same Protomaps v4 PMTiles | ODbL | — |

The originals are listed under "Optional upgrades" in the README.

## 2026-12-14 · D3 · Scoring parameters
- **Decision:** clue caps 100/95/89/81/71/59/45; distance fraction `2^-((max(0,d-25)/2500)^2)`.
- **Alternatives:** the brief's 100→20 caps with exponential decay (half at ~1,000 km); the grid's lowest-loss point (half 3,000 km, power 2.5).
- **Reason:** simulation showed the brief's values give experts < 450/1000; the lowest-loss point pays ≥ 88 % for anything within 1,500 km, which removes the reward for precision. See docs/GAME_DESIGN.md §6.

## 2026-12-14 · D4 · GitHub Pages enablement
- **Decision:** ship `.github/workflows/deploy.yml` (actions/deploy-pages) and document enabling Pages ("Settings → Pages → Source: GitHub Actions") as the one manual step.
- **Reason:** the GitHub API path for Pages settings is not permitted from the build environment.

## 2026-12-14 · D5 · Fame tiers and an easy opener
- **Decision:** tiers from fame-rank cuts at 2.5 %, 12 %, 35 % and 65 % (tier 1 = the top 2.5 %: capitals and world cities); round 1 draws tier 1 with an extra weight of `exp(6 · fame)`.
- **Alternatives:** equal quintiles (tier 1 = top 20 %); no boost.
- **Reason:** with quintiles, round 1 served places like "Kudus, Central Java", which are not easy for most players. The opener should be a household name (Rome, Santiago, Cape Town), so new players get a foothold.

## 2026-12-14 · D6 · Source label errors in CGAZ
- **Decision:** a reviewed `exclude_shape_ids` list in `config/pipeline.yaml` (two entries: polygons labelled "Naro-Fominsky District" and "Zanaga" that actually cover central Moscow and Brazzaville). Also, a Natural Earth place only counts towards a district's fame and card if its country matches and its admin-1 name or place name agrees with the district's names.
- **Alternatives:** trust CGAZ labels; drop CGAZ for per-country geoBoundaries files (API blocked).
- **Reason:** found by checking where each capital falls. The name check also stops cross-border credits such as Monaco being counted for Alpes-Maritimes.

## 2026-12-14 · D7 · Weak clue sets are rescheduled, not shown
- **Decision:** a district whose rendered clues are too thin (fewer than 2 place names or fewer than 5 road segments in OSM) is excluded and the schedule rebuilt (`unmapped repair`, loops until stable).
- **Alternatives:** the "no data here" panel from the first design draft.
- **Reason:** an empty clue still costs points, which feels unfair; with 36,000 playable districts there is no need to serve one.

## 2026-12-14 · D8 · Web stack
- **Decision:** vanilla TypeScript + Vite, MapLibre GL 5 in globe projection, a self-hosted Protomaps PMTiles basemap (zoom 0–5, 15 MB) and self-hosted glyphs; the map bundle is lazy-loaded.
- **Alternatives:** React/Svelte; Leaflet with raster tiles; a third-party tile API.
- **Reason:** the UI is small, so a framework would add more weight than it saves. A globe avoids Mercator's polar distortion for guessing. Self-hosting keeps the "no tracking" promise: the game makes no third-party requests.

## 2026-12-14 · D9 · Fact cards are templated from data
- **Decision:** "About this place" cards are built from the pipeline's own numbers (Köppen class from the ERA5 climatology, elevation range, land-cover shares, night-light percentile, population, area) with fixed sentence templates, plus links to Wikipedia and OpenStreetMap.
- **Alternatives:** Wikipedia extracts (blocked); generated prose.
- **Reason:** every statement can be traced to a dataset; no invented facts.

## 2026-12-14 · D10 · Practice and archive
- **Decision:** practice uses a separate pool of 320 districts in 8 encoded chunks; a game picks 5 that follow the daily tier ramp and avoids recently seen ones. Archive games replay past days and are stored separately, so they never touch streaks or daily stats.
- **Reason:** practice must never spoil a future daily puzzle.

## 2026-12-14 · D11 · Client state
- **Decision:** one localStorage key with an explicit schema version and forward migrations (`web/src/state/storage.ts`). Corrupt data is backed up and the game starts fresh, and a newer-than-known version is opened read-only.
- **Reason:** players keep their streak across releases, and an old tab after an update cannot clobber newer data.

## 2026-12-14 · D12 · Text clean-up of source names
- **Decision:** repair UTF-8 read as Latin-1 ("RegiÃ³n" → "Región") and title-case all-caps names at export.
- **Reason:** found in the Phase 5 review of round lists; affects a few CGAZ records.

## 2026-12-14 · D13 · Repair prefers districts that are already rendered
- **Decision:** when the schedule is rebuilt after an exclusion, districts whose clue set is already rendered and passes the weak-clue check get 1000× the draw weight; rendered but weak ones are dropped from the draw (`prefer_rendered` in `pipeline_steps.py`).
- **Alternatives:** keep the plain random draw and let `repair` loop; pre-check OSM place counts for the whole pool before scheduling.
- **Reason:** with a plain draw each rebuild picked about 1,000 new districts, roughly a third of them too thin, so three loops took four hours without settling. With the preference it settled in two loops. Final count: 510 districts excluded for weak clues.

## 2026-12-14 · D14 · Place-name labels never contain a country name
- **Decision:** `names_svg` skips any place whose name contains a country name (4+ letters, whole word, any Natural Earth language), using the same matcher as the leak check.
- **Alternatives:** allow it and accept leak-check failures; drop the whole names clue for those districts.
- **Reason:** the leak check found 145 such labels in 83 districts (towns called Lebanon, Peru, Granada, Island). Even when it names another country, it points at a country and could mislead or reveal.

## 2026-12-14 · D15 · Leak check reads the puzzle payload as ciphertext
- **Decision:** in puzzle files the encrypted field `p` must be strict base64 and is not searched for names; every other key and value is.
- **Reason:** searching the base64 text flagged chance letter runs ("/IiDA/" read as "Iida"), 60 false hits. Requiring strict base64 guarantees nothing readable hides in the payload, which is the property the check exists for.

## 2026-12-14 · D16 · Visual redesign "Legend"
- **Decision:** each of the seven clues owns a land-cover-style colour used for its tab, chip and strip cell; the primary action is ink, not a brand accent. Bricolage Grotesque for display, Public Sans for text, both self-hosted (OFL). Process and screenshots in `design/`.
- **Alternatives:** "Night pass" (dark, night-lights led) and "Survey sheet" (paper map sheet), in `design/moodboards.html`.
- **Reason:** chosen by the owner. The clue colours turn the game's core mechanic (seven clues, each costing points) into the visual system, so the share grid, the tabs and the home legend all read the same way.

## 2026-12-16 · D17 · Version 2: a GeoGuessr clue trainer
- **Decision:** replace the district game with a daily "spot the clue" game: one roadside clue per round, four country options, a tip card after every answer. Rebuilt in the same repository; the pipeline and its data are removed, v1 stays in history.
- **Reason:** owner feedback on v1: it worked but was too hard and not fun ("no one knows this"). GeoGuessr clues are learnable, and each round now teaches one thing.

## 2026-12-16 · D18 · Plonk It: links only, tips written for Unmapped
- **Decision:** do not collect Plonk It guide content. Link each answer country to its guide; write all tips ourselves, keeping only what we are sure of.
- **Reason:** plonkit.net's robots.txt disallows AI crawlers (ClaudeBot, anthropic-ai), sets `ai-train=no`, and reserves rights under the EU DSM Directive Art. 4. Its images are mostly Street View captures. One guide page fetched during exploration was deleted.

## 2026-12-16 · D19 · Drawn clues instead of Wikimedia Commons photos (for now)
- **Decision:** clues are parametric SVG drawings (plates, signs, street-name signs, road lines, bollards) instead of Commons photos.
- **Alternatives:** Commons photos, the owner's first choice.
- **Reason:** a probe of Commons found good coverage for road signs but thin or no categories for plates, bollards and road markings, and the API returned HTTP 429 from this network for most requests. Drawings show exactly the feature being taught and nothing that gives the answer away. Commons photos can still be added later for clue types it covers well.

## 2026-12-16 · D20 · Text outlined at build time
- **Decision:** text in clue drawings is shaped with HarfBuzz (harfbuzzjs) at build time and stored as SVG paths in `web/src/generated/outlines.json`; `npm run check-content` fails if it is stale.
- **Alternatives:** web fonts for each script; relying on system fonts.
- **Reason:** system fonts differ by device and some lack Khmer or Sinhala; shipping a dozen web fonts would cost several MB. The outlines are stored as relative paths: 272 KB raw, 39 KB gzipped for 172 texts. Where a script font lacks Latin letters or digits (Thai plates), those runs fall back to Noto Sans.

## 2026-12-16 · D21 · Hybrid images, one medium per clue type
- **Decision:** each clue type uses one medium for every clue of that type. Photos from Wikimedia Commons are planned for road signs, driving side and road lines; plates, scripts and bollards stay drawn. A type only switches to photos once every clue of that type has a photo with a checked licence; until then the whole type stays drawn.
- **Alternatives:** choosing photo or drawing clue by clue (rejected by the owner as inconsistent); photos everywhere; drawings only.
- **Reason:** mixing media within a type looks inconsistent, and the owner wants real pictures where they exist. Commons search (the API and file pages) still returns HTTP 429 from this network; direct file downloads from upload.wikimedia.org work, so photos can be added once file names and licences are known.

## 2026-12-16 · D22 · Typed answers with two tries, no hints
- **Decision:** the player types the country and picks it from a list of every inhabited country and territory on the map (names from the browser's English region names, plus aliases such as USA, UK, Holland, Czech Republic). Two tries: 2 points right first time, 1 on the second try, 0 for a miss. "I don't know" ends the round. Share squares: green, yellow, red.
- **Alternatives:** four options with a hint (v2), the owner found it too easy to guess; one try only.
- **Reason:** the owner asked for typed answers and no hints. A second try keeps the 2/1/0 scoring and the three share colours, and suggesting from all 232 inhabited places on the map stops the list from giving the answer set away. Storage moved to v4: an old answer's pick became its one guess, and a right answer after a hint counts as a right second try (same points).

## 2026-12-16 · D23 · Passport stamps as achievements
- **Decision:** a country is stamped when every one of its clues has been answered right (the latest answer to each is right). A stamp stays once earned. Stamps, the stamp map and progress per country appear only on the Passport page, which replaces the clue book; rounds and the end-of-day summary do not mention them.
- **Alternatives:** a stamp for every right answer (the first mock-up); progress shown after each answer (the owner asked to remove it).
- **Reason:** the owner wanted stamps to mean "I know this country", and kept as an achievements page. Countries need several clues each for this to mean anything, so content is being grown to at least four clues per country.

## 2026-12-16 · D24 · Flags as images
- **Decision:** flags are SVG images from flag-icons (MIT), one file per country in `web/public/flags/`, loaded only when shown.
- **Reason:** flag emoji show as letters on Windows. The largest flag (Serbia) is about 50 KB gzipped; most are under 2 KB.

## 2026-12-16 · D25 · Retire clues that fit two countries
- **Decision:** with typed answers, a clue must point to one country from its picture alone. Clues whose picture is shared by another country, or whose text fits another country equally well (Swahili for Kenya and Tanzania, Portuguese words for Portugal and Brazil, Malay for Malaysia and Brunei), are kept out of the game in `RETIRED` with a reason each. The content build fails if one picture stands for two countries.
- **Alternatives:** accepting several answers per clue; keeping options for those clues only.
- **Reason:** both alternatives make the clue teach less. Retired clues stay in the source, so they can come back with a more specific picture (for example a Commons photo for driving side). 365 clues are active across 90 countries; Botswana and Eswatini have one each, because no further clue for them could be confirmed. Of the 43 further countries with a Plonk It guide that were considered, 11 were added (4 clues each); the rest were left out until 4 clues each can be confirmed, or because every picture would be shared with a neighbour (Curaçao and Aruba, Guam and the Northern Marianas).

## 2026-12-20 · D26 · Every daily trip mixes clue types
- **Decision:** a daily trip holds at most two clues of one type and at most three that look like signs (script and sign clues), never one country twice, and a country rests three days when the pool allows. Each level keeps one seeded queue per clue type; a clue comes back only once the rest of its level and type has been used, and never within 14 days. Each round draws its type weighted by that type's unused clues, and the day is searched as a whole, so an early round changes its pick when a later round would have nothing that fits.
- **Alternatives:** one queue per level, skipping clues that do not fit (the first version of this rule): it took the next days' clues, so the same clue came up on two days running (295 times in a year), and partway through a cycle only sign clues were left.
- **Reason:** 60% of clues are text on signs, so a trip of at most two per type cannot follow one shared order. With a queue per type, plates and roads come round more often than signs, every rule holds over ten years of days, and every clue comes up within 300 days. Changing the schedule reshuffled the days.

## 2026-12-20 · D27 · Dev tools on the live site during development
- **Decision:** "Skip to next trip" shows on every build while `GAME.dev_tools` is true; `?dev=off` hides it in one browser. Turn the flag off for launch.
- **Reason:** the owner tests on the deployed site, where the `?dev` switch alone was easy to miss.

## 2026-12-20 · D28 · A daily mystery country replaces the five-stop trip
- **Decision:** each day is one mystery country found from its clues: five guesses, hardest clue first, each miss shows distance and direction and reveals the next clue. No text hints. The passport stamps a country when it is found, with a rank from the guesses needed (Local, Insider, Explorer, Traveller, Tourist); a quicker find later raises it. Only countries with at least five clues can be the mystery. Practice keeps the single-clue drill. Supersedes D23 (stamps for knowing every clue) and D26 (the trip picker).
- **Alternatives:** keeping five single clues with a better score screen; six guesses with text hints (region, driving side, first letter) once the clues ran out (built, then dropped at the owner's request).
- **Reason:** the owner found the five-stop trip played like flashcards. One country with a narrowing search has a story, a near-miss and a result worth sharing, and the passport rewards finding rather than memorising. Five guesses means five clues per country, so countries with four clues need a fifth before they come back. Saves from the trip game keep their played days for the streak; old stamps are cleared because they meant something else.


## 2026-12-21 · D29 · Clues are revealed by how much their type gives away
- **Decision:** a day's clues come in a fixed order of type: roadside metas (bollards, poles, camera car, scenery, road lines), then signs, plates, language, currency, phone code and web domain; a clue's own difficulty only breaks ties. Narrowing clues (a shared currency, a roof rack) never come first.
- **Alternatives:** hardest first by each clue's hand-set difficulty (the earlier rule).
- **Reason:** hand-set difficulty was inconsistent across types: Iceland opened with its phone code (+354 names the country) and ended with its yellow bollards. A trainer should open with the meta a player has to recognise and end with text that gives the answer.

## 2026-12-21 · D30 · Alternate clues per type take turns
- **Decision:** a country may have several clues of one type. A day shows one clue per type; alternates take turns on each visit, and a country with more types than guesses moves on to a different set of types. The 370 clues that the one-per-type rule had retired are back as alternates (1,018 active clues).
- **Alternatives:** one clue per type per country (the earlier rule): with 121 playable countries, every repeat after 121 days showed exactly the same five clues.
- **Reason:** the owner asked what happens after a full cycle. Countries come round again in a new order and never within 30 days; now their clues change too. Practice gets the alternates as well, so the practice badges count more clues.

## 2026-12-21 · D31 · A clue that prints the country's name comes last
- **Decision:** the content build marks a clue whose picture prints the answer's name, in English or the local language (a plate saying COSTA RICA, a Bulgarian sign saying България); a day shows it last and never opens with it.
- **Reason:** after D29 ordered clues by type, Costa Rica's day opened with its own name on a plate.

## 2026-12-21 · D32 · Cleanup after the format changes
- **Decision:** removed what the earlier formats left behind: practice points and two tries, the clue book, trip and scoring CSS (39 rules), unused helpers, and the v1/v2 design explorations and screenshots in `design/` (still in git history). `design/brief.md` and `design/review.md` now describe the current game.
