// Writes src/generated/geo.json (position, region and driving side per country) from
// content/data/countries.json, for the mystery-country distance and direction hints.
import { readFileSync, writeFileSync } from 'node:fs';

const src = JSON.parse(readFileSync(new URL('../../content/data/countries.json', import.meta.url), 'utf8'));
const out = {};
for (const [cc, c] of Object.entries(src).sort()) {
  if (typeof c.lat !== 'number' || typeof c.lon !== 'number') continue;
  out[cc] = { lat: c.lat, lon: c.lon, region: c.region, subregion: c.subregion, drive: c.facts?.driving_side };
}
writeFileSync(new URL('../src/generated/geo.json', import.meta.url), `${JSON.stringify(out)}\n`);
console.log(`wrote src/generated/geo.json: ${Object.keys(out).length} countries`);
