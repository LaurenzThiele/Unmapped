// Renders public/og.png (1200x630 social preview) with the preinstalled Chromium.
// Run: node scripts/og-image.mjs   (no place-specific content, so it never spoils a puzzle)
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const out = fileURLToPath(new URL('../public/og.png', import.meta.url));
// inline the self-hosted fonts: setContent pages cannot load file:// URLs
const font = (p) => `data:font/woff2;base64,${readFileSync(new URL(`../public/fonts/web/${p}`, import.meta.url)).toString('base64')}`;
const clues = [
  ['Climate', '#3e78b2', '#fff'],
  ['Land cover', '#2e6e40', '#fff'],
  ['Terrain', '#96a050', '#15191b'],
  ['Night lights', '#18244a', '#fff'],
  ['Roads', '#c44034', '#fff'],
  ['Place names', '#e8c45a', '#15191b'],
  ['Shape', '#54a096', '#15191b'],
];
const html = `<!doctype html><html><head><style>
@font-face{font-family:B;src:url(${font('bricolage-grotesque-latin.woff2')}) format('woff2');font-weight:200 800}
@font-face{font-family:P;src:url(${font('public-sans-latin.woff2')}) format('woff2');font-weight:100 900}
</style></head><body style="margin:0">
<div style="width:1200px;height:630px;background:#f7f7f3;color:#15191b;box-sizing:border-box;padding:70px 80px;display:flex;flex-direction:column;justify-content:space-between;font-family:P,sans-serif">
  <div style="display:flex;justify-content:space-between;align-items:baseline">
    <div style="font-family:B;font-weight:800;font-size:44px;letter-spacing:-0.035em"><span style="color:#565d61">Un</span>mapped</div>
    <div style="font-size:26px;color:#565d61">A daily geography game</div>
  </div>
  <div style="font-family:B;font-weight:800;font-size:104px;line-height:.92;letter-spacing:-0.045em">Five places. Seven clues.<br>No map.</div>
  <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:8px">${clues
    .map(([t, bg, fg]) => `<div style="background:${bg};color:${fg};border-radius:12px;height:72px;display:flex;align-items:center;justify-content:center;font-weight:600;font-size:20px">${t}</div>`)
    .join('')}</div>
</div></body></html>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
await page.setContent(html);
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: out });
await browser.close();
console.log(`wrote ${out}`);
