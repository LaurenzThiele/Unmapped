# Data sources for content/data/

`countries.json` is built by `build_countries.py` (run with `python3 -I build_countries.py <world-countries countries.json> <country-by-driving-side.json> ../clues.json countries.json`). Fetched 2026-12-20.

## 1. world-countries (mledoze/countries)

- What we take: name, lat/lon (`latlng`, a rough representative point, often whole degrees, not the capital), capital, land borders (alpha-3 converted to alpha-2), region, subregion, area, landlocked, ccTLD, calling code (`idd`), currencies, languages.
- URL: https://github.com/mledoze/countries (npm: https://www.npmjs.com/package/world-countries)
- Version: npm `world-countries` 5.1.0, tarball https://registry.npmjs.org/world-countries/-/world-countries-5.1.0.tgz (sha256 329eb6ef4099ffb590219c9beb634bf489a5e4b10d8ab0ac52a58ebf7b9f8495)
- Licence: Open Database License (ODbL) 1.0, https://opendatacommons.org/licenses/odbl/1.0/
- What the licence requires: attribution, and share-alike. `countries.json` is a derived database, so it must stay under ODbL. The game code itself does not need to be ODbL (the game is a "Produced Work").
- Attribution text to show (for example in an About or Credits screen):
  > Country data from "world-countries" by Mohammed Le Doze (https://github.com/mledoze/countries), licensed under the ODbL 1.0.

## 2. country-json (samayo/country-json): driving side only

- What we take: `facts.driving_side`. world-countries 5.1.0 has **no** car/driving-side field. REST Countries' `car.side` data is not reachable from here: its v3 file is not in the apilayer GitHub repo, and the GitLab host is blocked.
- URL: https://github.com/samayo/country-json/blob/master/src/country-by-driving-side.json
- Version: `master` branch as of 2026-12-20 (raw file sha256 8c484ca8a7713fbffc9aa8e36fbabff8bbd25826573107c5c4d9262e0e8e9da0). The repo has no release tag.
- Licence: MIT, "Copyright (c) 2015 Samson Daniel"
- Attribution text to show:
  > Driving-side data from "country-json" by Samson Daniel (https://github.com/samayo/country-json), MIT License.
- Quality caveats: the file is keyed by country name, which the build maps to ISO codes. It has known errors. "England" is listed as "right", so it was skipped, as were the obsolete or sub-national names Scotland, Wales, Northern Ireland and Netherlands Antilles. Seven entries contradict well-known facts (GI, NC, VU and WF drive on the right; BM, NF and VI drive on the left), so `driving_side` is left out for them instead of being guessed. There is no entry for Taiwan (TW), Kosovo (XK), Åland (AX), Curaçao (CW), Sint Maarten (SX), Caribbean Netherlands (BQ), Saint-Barthélemy (BL) or Saint-Martin (MF).

## Not used

- Wikimedia Commons API: returned HTTP 429 to a single polite test request on 2026-12-20, so it was not used.
- plonkit.net: not fetched (robots.txt disallows AI crawlers).
