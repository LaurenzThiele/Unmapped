/**
 * Every country (and territory) on the map, for the typed answer. Names come from the game's
 * content where it has them, otherwise from the browser's own English region names.
 */
import { CONTENT } from './content';

/** Uninhabited territories, left out of the answer list (no one plays a clue there). */
const UNINHABITED = new Set(['GS', 'TF', 'HM', 'IO']);

const CODES = 'AD AE AF AG AI AL AM AO AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BR BS BT BW BY BZ CA CD CF CG CH CI CK CL CM CN CO CR CU CV CW CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GG GH GL GM GN GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RO RS RU RW SA SB SC SD SE SG SH SI SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TL TM TN TO TR TT TV TW TZ UA UG US UY UZ VA VC VE VG VI VN VU WF WS XK YE ZA ZM ZW'
const CODES = 'AD AE AF AG AI AL AM AO AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BR BS BT BW BY BZ CA CD CF CG CH CI CK CL CM CN CO CR CU CV CW CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GG GH GI GL GM GN GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TL TM TN TO TR TT TV TW TZ UA UG US UY UZ VA VC VE VG VI VN VU WF WS XK YE ZA ZM ZW'
  .split(' ')
  .filter((c) => !UNINHABITED.has(c));

/** Other names people type. Matched like names, shown with the real name. */
const ALIASES: Record<string, string[]> = {
  US: ['USA', 'United States of America', 'America'],
  GB: ['UK', 'Great Britain', 'Britain', 'England', 'Scotland', 'Wales', 'Northern Ireland'],
  NL: ['Holland'],
  CZ: ['Czech Republic'],
  KR: ['Korea', 'Republic of Korea'],
  KP: ['North Korea'],
  AE: ['UAE', 'Emirates'],
  MK: ['Macedonia'],
  SZ: ['Swaziland'],
  TR: ['Türkiye', 'Turkiye'],
  CI: ['Ivory Coast', "Côte d'Ivoire"],
  CD: ['DRC', 'DR Congo', 'Congo-Kinshasa'],
  CG: ['Congo-Brazzaville', 'Republic of the Congo'],
  MM: ['Burma'],
  CV: ['Cape Verde'],
  TL: ['East Timor'],
  VA: ['Vatican'],
  RU: ['Russian Federation'],
  LA: ['Lao'],
  VN: ['Viet Nam'],
  BA: ['Bosnia'],
  PS: ['Palestine'],
};

let displayNames: Intl.DisplayNames | null = null;
function regionName(code: string): string {
  try {
    displayNames ??= new Intl.DisplayNames(['en'], { type: 'region' });
    return displayNames.of(code) ?? code;
  } catch {
    return code;
  }
}

export interface Place {
  code: string;
  name: string;
  aliases: string[];
}

let places: Place[] | null = null;
export function allPlaces(): Place[] {
  places ??= CODES.map((code) => ({ code, name: CONTENT.countries[code]?.name ?? regionName(code), aliases: ALIASES[code] ?? [] }));
  return places;
}

export function placeName(code: string): string {
  return allPlaces().find((p) => p.code === code)?.name ?? CONTENT.countries[code]?.name ?? code;
}

/** Lower case, no accents, no punctuation: "Côte d’Ivoire" -> "cote divoire". */
export function norm(s: string): string {
  return s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Places matching what was typed, best first: a name that starts with it, then a word in the
 * name that starts with it, then an alias that does.
 */
export function suggest(typed: string, limit = 6): Place[] {
  const q = norm(typed);
  if (!q) return [];
  const scored: [number, Place][] = [];
  for (const p of allPlaces()) {
    const n = norm(p.name);
    let score = -1;
    if (n === q) score = 0;
    else if (n.startsWith(q)) score = 1;
    else if (n.split(' ').some((w) => w.startsWith(q))) score = 2;
    else if (p.aliases.some((a) => norm(a) === q)) score = 0.5;
    else if (p.aliases.some((a) => norm(a).startsWith(q))) score = 3;
    if (score >= 0) scored.push([score, p]);
  }
  return scored
    .sort((a, b) => a[0] - b[0] || a[1].name.localeCompare(b[1].name))
    .slice(0, limit)
    .map(([, p]) => p);
}

/** The place a full answer names exactly (by name or alias), if any. */
export function exactPlace(typed: string): Place | null {
  const q = norm(typed);
  if (!q) return null;
  return allPlaces().find((p) => norm(p.name) === q || p.aliases.some((a) => norm(a) === q)) ?? null;
}
