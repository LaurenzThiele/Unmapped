// Turns every text that appears in a clue visual into SVG outlines, shaped with HarfBuzz and
// Noto fonts (SIL Open Font License). The game then draws Thai, Khmer, Sinhala, Hangul and
// the rest identically on every device without shipping a single font file.
//
// Output: src/generated/outlines.json, { "<role>|<text>": { d, w } } in units of 1/1000 em,
// baseline at y = 0, y pointing down (SVG). Fonts are cached in web/.font-cache/.
//
// Usage: node scripts/outline-text.mjs [--check]   (--check fails if the output is stale)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as hb from 'harfbuzzjs';

const WEB = join(dirname(fileURLToPath(import.meta.url)), '..');
const CONTENT = join(WEB, '..', 'content', 'clues.json');
const OUT = join(WEB, 'src', 'generated', 'outlines.json');
const CACHE = join(WEB, '.font-cache');

const NOTO = 'https://raw.githubusercontent.com/notofonts/notofonts.github.io/main/fonts';
const CJK = 'https://raw.githubusercontent.com/notofonts/noto-cjk/main/Sans/SubsetOTF';
export const FONTS = {
  latin: `${NOTO}/NotoSans/hinted/ttf/NotoSans-Bold.ttf`,
  plate: `${NOTO}/NotoSans/hinted/ttf/NotoSans-CondensedBold.ttf`,
  thai: `${NOTO}/NotoSansThai/hinted/ttf/NotoSansThai-Bold.ttf`,
  khmer: `${NOTO}/NotoSansKhmer/hinted/ttf/NotoSansKhmer-Bold.ttf`,
  sinhala: `${NOTO}/NotoSansSinhala/hinted/ttf/NotoSansSinhala-Bold.ttf`,
  bengali: `${NOTO}/NotoSansBengali/hinted/ttf/NotoSansBengali-Bold.ttf`,
  devanagari: `${NOTO}/NotoSansDevanagari/hinted/ttf/NotoSansDevanagari-Bold.ttf`,
  hebrew: `${NOTO}/NotoSansHebrew/hinted/ttf/NotoSansHebrew-Bold.ttf`,
  jp: `${CJK}/JP/NotoSansJP-Bold.otf`,
  kr: `${CJK}/KR/NotoSansKR-Bold.otf`,
  tc: `${CJK}/TC/NotoSansTC-Bold.otf`,
};

const RANGES = [
  [/[฀-๿]/, 'thai'],
  [/[ក-៿]/, 'khmer'],
  [/[඀-෿]/, 'sinhala'],
  [/[ঀ-৿]/, 'bengali'],
  [/[ऀ-ॿ]/, 'devanagari'],
  [/[֐-׿]/, 'hebrew'],
  [/[가-힯ᄀ-ᇿ]/, 'kr'],
  [/[぀-ヿ]/, 'jp'],
];

/** Font for a text: by script, with Han characters resolved by the clue's country. */
export function fontFor(text, role, country) {
  for (const [re, font] of RANGES) if (re.test(text)) return font;
  if (/[一-鿿]/.test(text)) return country === 'TW' ? 'tc' : 'jp';
  return role === 'plate' ? 'plate' : 'latin';
}

/** Every [role, text, country] a clue visual draws. Keep in sync with src/ui/visuals.ts. */
export function textsOf(clue) {
  const v = clue.visual;
  const out = [];
  const add = (role, t) => t && out.push([role, String(t), clue.country]);
  if (v.kind === 'script') v.lines.forEach((l) => add('sign', l));
  if (v.kind === 'sign') add('sign', v.text);
  if (v.kind === 'plate') {
    add('plate', v.text);
    add('plate', v.header);
    add('plate', v.kana);
    add('label', v.left?.label);
    add('label', v.right?.label);
    add('label', v.top?.label);
    add('plate', v.regionBox?.code);
    add('label', v.regionBox?.suffix);
  }
  return out;
}

async function fontData(name) {
  mkdirSync(CACHE, { recursive: true });
  const url = FONTS[name];
  const file = join(CACHE, url.split('/').pop());
  if (!existsSync(file)) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`font download failed: ${res.status} ${url}`);
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 10_000) throw new Error(`font looks wrong (${buf.length} bytes): ${url}`);
    writeFileSync(file, buf);
  }
  return readFileSync(file);
}

const fonts = new Map();
async function hbFont(name) {
  if (!fonts.has(name)) {
    const data = await fontData(name);
    const face = new hb.Face(new hb.Blob(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength)));
    fonts.set(name, { font: new hb.Font(face), upem: face.upem });
  }
  return fonts.get(name);
}

/** Shape ``text`` and return one SVG path (1/1000 em units, y down) plus its advance width. */
export async function outline(text, fontName) {
  const { font, upem } = await hbFont(fontName);
  const s = 1000 / upem;
  const buffer = new hb.Buffer();
  buffer.addText(text);
  buffer.guessSegmentProperties();
  hb.shape(font, buffer);
  const infos = buffer.getGlyphInfos();
  const pos = buffer.getGlyphPositions();
  let pen = 0;
  const parts = [];
  for (const [i, g] of infos.entries()) {
    const p = pos[i];
    const ox = pen + p.xOffset;
    const oy = p.yOffset;
    const path = font.glyphToPath(g.codepoint);
    if (path) {
      // glyphToPath emits absolute commands with x,y pairs in font units (y up).
      let k = 0;
      parts.push(
        path.replace(/-?\d+(?:\.\d+)?/g, (num) => {
          const v = Number(num);
          const out = k % 2 === 0 ? Math.round((v + ox) * s) : Math.round(-(v + oy) * s);
          k++;
          return String(out);
        }),
      );
    }
    pen += p.xAdvance;
  }
  buffer.destroy?.();
  const d = parts.join('');
  if (!d) throw new Error(`no outlines for ${JSON.stringify(text)} in ${fontName}`);
  return { d, w: Math.round(pen * s) };
}

async function main() {
  const check = process.argv.includes('--check');
  const content = JSON.parse(readFileSync(CONTENT, 'utf8'));
  const result = {};
  for (const clue of content.clues) {
    for (const [role, text, country] of textsOf(clue)) {
      const key = `${role}|${text}`;
      if (result[key]) continue;
      result[key] = await outline(text, fontFor(text, role, country));
    }
  }
  const sorted = Object.fromEntries(Object.entries(result).sort(([a], [b]) => a.localeCompare(b)));
  const json = JSON.stringify(sorted) + '\n';
  if (check) {
    const current = existsSync(OUT) ? readFileSync(OUT, 'utf8') : '';
    if (current !== json) {
      console.error('src/generated/outlines.json is out of date: run `make content`');
      process.exit(1);
    }
    console.log(`outlines up to date (${Object.keys(sorted).length} texts)`);
    return;
  }
  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, json);
  console.log(`wrote ${OUT}: ${Object.keys(sorted).length} texts, ${(json.length / 1024).toFixed(0)} KB`);
}

await main();
