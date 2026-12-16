const { chromium, devices } = require('playwright');
// Records README frames from a demo puzzle (only districts that are not scheduled).
// Usage: export a demo puzzle into web/public/puzzles, run `npx vite preview`, then
//   node scripts/record-demo.cjs <out-dir>
const out = process.argv[2] ?? 'demo-frames';
require('node:fs').mkdirSync(out, { recursive: true });
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  await page.clock.setFixedTime(new Date(2026, 11, 14, 10, 0, 0));
  await page.addInitScript(() => { if (!localStorage.getItem('unmapped')) localStorage.setItem('unmapped', JSON.stringify({ version: 2, tutorialSeen: true })); });
  let i = 0;
  const shot = async (name, full = false) => { await page.screenshot({ path: `${out}/${String(i++).padStart(2, '0')}-${name}.png`, fullPage: full }); };
  await page.goto('http://localhost:4173/Unmapped/?demo');
  await page.waitForTimeout(600);
  await shot('home');
  await page.click('.play-btn');
  await page.waitForSelector('.clue-card');
  await page.waitForTimeout(1200);
  await shot('climate');
  for (const n of ['landcover', 'terrain', 'lights']) {
    await page.click('.actions .btn >> nth=0');
    await page.waitForTimeout(1200);
    await shot(n);
  }
  await page.click('#tab-map');
  await page.waitForSelector('.map-box[data-ready=true]');
  await page.waitForTimeout(800);
  const box = await page.locator('.map-box canvas').boundingBox();
  // DEMO_TARGETS="lon,lat;lon,lat;..." gives one guess per round; the page is opened with
  // ?demo, which exposes the map, so each target is projected to its exact pixel.
  const targets = (process.env.DEMO_TARGETS ?? '12,22').split(';').map((t) => t.split(',').map(Number));
  const aim = async (b, r) => {
    const ll = targets[Math.min(r, targets.length - 1)];
    for (let k = 0; k < 4; k++) {
      const p = await page.evaluate((x) => window.demoMap.project(x), ll);
      // clear of the edges, the attribution above and the thumbnail and button below
      if (p.x > 40 && p.x < b.width - 40 && p.y > 70 && p.y < b.height - 140) return [b.x + p.x, b.y + p.y];
      // drag the globe like a player would, moving the target towards the middle
      const cx = b.x + b.width / 2, cy = b.y + b.height * 0.4;
      const clamp = (v, m) => Math.max(-m, Math.min(m, v));
      const dx = clamp(b.x + p.x - cx, b.width * 0.4), dy = clamp(b.y + p.y - cy, b.height * 0.3);
      await page.mouse.move(cx, cy);
      await page.mouse.down();
      await page.mouse.move(cx - dx, cy - dy, { steps: 10 });
      await page.mouse.up();
      await page.waitForTimeout(700);
    }
    throw new Error(`could not bring ${ll} into view`);
  };
  await shot('map');
  await page.mouse.click(...(await aim(box, 0)));
  await page.waitForTimeout(500);
  await shot('pin');
  await page.click('.map-confirm');
  await page.waitForTimeout(2600);
  await shot('result');
  await page.evaluate(() => window.scrollTo(0, 380));
  await page.waitForTimeout(400);
  await shot('card');
  for (let r = 0; r < 4; r++) {
    await page.click('.next-btn');
    await page.waitForSelector('.clue-card');
    await page.click('.actions .btn >> nth=0');
    await page.click('.actions .btn >> nth=0');
    await page.click('#tab-map');
    await page.waitForTimeout(1200); // let the zoom-out from the last result finish
    const b = await page.locator('.map-box canvas').boundingBox();
    await page.mouse.click(...(await aim(b, r + 1)));
    await page.click('.map-confirm');
    await page.waitForTimeout(900);
  }
  await page.click('.next-btn');
  await page.waitForTimeout(1600);
  await shot('summary');
  await browser.close();
})();
