// Renders public/og.png (1200x630 social preview) with the preinstalled Chromium.
// Run: node scripts/og-image.mjs   (no place-specific content, so it never spoils a puzzle)
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const out = fileURLToPath(new URL('../public/og.png', import.meta.url));
const favicon = readFileSync(fileURLToPath(new URL('../public/favicon.svg', import.meta.url)), 'utf8');
const squares = ['#3f8f5a', '#3f8f5a', '#d9a92c', '#c8553d', '#3f8f5a'];
const html = `<!doctype html><html><body style="margin:0">
<div style="width:1200px;height:630px;background:#f3efe6;display:flex;align-items:center;gap:70px;padding:0 90px;box-sizing:border-box;font-family:'Noto Sans',system-ui,sans-serif;color:#1f2a2e">
  <div style="width:300px;height:300px;flex:none">${favicon.replace('<svg ', '<svg width="300" height="300" ')}</div>
  <div>
    <div style="font-family:Georgia,serif;font-weight:700;font-size:112px;line-height:1">Un<span style="color:#c8553d">mapped</span></div>
    <div style="font-size:38px;margin:22px 0 34px;color:#5a6264">Five mystery places a day.<br>No map, only clues.</div>
    <div style="display:flex;gap:14px">${squares.map((c) => `<div style="width:62px;height:62px;border-radius:12px;background:${c}"></div>`).join('')}</div>
  </div>
</div></body></html>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
await page.setContent(html);
await page.screenshot({ path: out });
await browser.close();
console.log(`wrote ${out}`);
