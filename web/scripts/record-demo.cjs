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
  await page.goto('http://localhost:4173/Unmapped/');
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
  // rotate the globe west towards North America
  await page.mouse.move(box.x + box.width * 0.25, box.y + box.height * 0.45);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.95, box.y + box.height * 0.6, { steps: 12 });
  await page.mouse.up();
  await page.waitForTimeout(1500);
  await shot('map');
  await page.mouse.click(box.x + box.width * 0.46, box.y + box.height * 0.42);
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
    await page.waitForTimeout(700);
    const b = await page.locator('.map-box canvas').boundingBox();
    await page.mouse.click(b.x + b.width * (0.4 + r * 0.08), b.y + b.height * 0.5);
    await page.click('.map-confirm');
    await page.waitForTimeout(900);
  }
  await page.click('.next-btn');
  await page.waitForTimeout(1600);
  await shot('summary');
  await browser.close();
})();
