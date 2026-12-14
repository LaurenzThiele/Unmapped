import { expect, test, type Page } from '@playwright/test';

// Puzzle #2 (the day after launch), fixed so the test does not depend on today's date.
const DAY_TWO = new Date(2026, 11, 15, 10, 0, 0);

/** Runs before every page load: a returning player who has seen the tutorial (kept across reloads). */
function seenTutorial(): void {
  if (!localStorage.getItem('unmapped')) localStorage.setItem('unmapped', JSON.stringify({ version: 2, tutorialSeen: true }));
}

async function openMapTab(page: Page): Promise<void> {
  await page.locator('.clue-card').waitFor(); // the round has rendered
  const tab = page.locator('#tab-map');
  if (await tab.isVisible()) await tab.click();
}

async function guessAt(page: Page, fx: number, fy: number): Promise<void> {
  await expect(page.locator('.result')).toHaveCount(0); // the previous round's result is gone
  await openMapTab(page);
  const canvas = page.locator('.map-box canvas');
  await expect(canvas).toBeVisible();
  await expect(page.locator('.map-box')).toHaveAttribute('data-ready', 'true', { timeout: 15_000 });
  const box = await canvas.boundingBox();
  if (!box) throw new Error('map canvas has no size');
  await page.mouse.click(box.x + box.width * fx, box.y + box.height * fy);
  const confirm = page.locator('.map-confirm');
  await expect(confirm).toBeEnabled();
  await confirm.click();
  await expect(page.locator('.result')).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(DAY_TWO);
});

test('first visit shows the tutorial, then the home screen', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByRole('dialog', { name: 'How to play' })).toBeVisible();
  await page.getByRole('button', { name: 'Let’s play' }).click();
  await expect(page.locator('.hero-title')).toContainText('Unmapped');
  await expect(page.locator('.folder-tab')).toHaveText('Case #2');
  await page.reload();
  await expect(page.getByRole('dialog', { name: 'How to play' })).toHaveCount(0);
});

test('plays a full daily puzzle and shares a spoiler-free result', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(seenTutorial);
  await page.goto('./#/play');
  await expect(page.locator('.round-label')).toHaveText('Round 1 of 5');
  await expect(page.locator('.clue-img-wrap img')).toHaveAttribute('src', /\/Unmapped\/clues\/[0-9a-f]{20}\.svg$/);
  // reveal two more clues in round 1: the cap drops 100 -> 95 -> 89
  await expect(page.locator('.cap')).toContainText('100');
  await page.locator('.actions .btn').first().click();
  await page.locator('.actions .btn').first().click();
  await expect(page.locator('.cap')).toContainText('89');
  await expect(page.locator('.clue-tab:not(.locked)')).toHaveCount(3);
  for (let r = 1; r <= 5; r++) {
    await expect(page.locator('.round-label')).toHaveText(`Round ${r} of 5`);
    await guessAt(page, 0.3 + 0.1 * r, 0.45);
    await expect(page.locator('.place-name')).not.toBeEmpty();
    await page.locator('.next-btn').click();
  }
  await expect(page.locator('.total-num')).toBeVisible();
  const share = await page.locator('.share-preview').innerText();
  expect(share).toMatch(/^🌍 Unmapped #2 · \d{1,4}\/1000\n[🟩🟨🟧🟥]{5}\n🔎 3·1·1·1·1 clues\nlaurenzthiele\.github\.io\/Unmapped$/u);
  const total = Number(/· (\d+)\/1000/.exec(share)?.[1]);
  await expect(page.locator('.total-num')).toHaveText(String(total), { timeout: 5000 });
  await expect(page.locator('.row')).toHaveCount(5);
  await page.locator('.share-btn').click();
  await expect(page.locator('.toast')).toBeVisible();

  // the result survives a reload and counts in the statistics
  await page.goto('./#/play');
  await expect(page.locator('.share-preview')).toHaveText(share);
  await page.getByRole('button', { name: 'Statistics' }).first().click();
  await expect(page.locator('.stat-grid div').first()).toContainText('1');
  await page.keyboard.press('Escape');

  // the discovered map and the archive render
  await page.goto('./#/discovered');
  await expect(page.locator('.page h1')).toHaveText('Your discovered world');
  await expect(page.locator('.page p').first()).toContainText('5 districts');
  await page.goto('./#/archive');
  await expect(page.locator('.archive-item')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('a half-played puzzle resumes where it was left', async ({ page }) => {
  await page.addInitScript(seenTutorial);
  await page.goto('./#/play');
  await page.locator('.actions .btn').first().click();
  await guessAt(page, 0.5, 0.5);
  await page.goto('./');
  await expect(page.locator('.play-btn')).toContainText('Continue · round 2 of 5');
  await page.locator('.play-btn').click();
  await expect(page.locator('.round-label')).toHaveText('Round 2 of 5');
  await expect(page.locator('.cap')).toContainText('100');
});

test('settings switch to dark mode and the colour-blind palette', async ({ page }) => {
  await page.addInitScript(seenTutorial);
  await page.goto('./');
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Dark' }).click();
  await page.getByRole('button', { name: 'Colour-blind' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('html')).toHaveAttribute('data-palette', 'colourblind');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('practice mode plays five rounds without touching the streak', async ({ page }) => {
  await page.addInitScript(seenTutorial);
  await page.goto('./#/practice');
  for (let r = 1; r <= 5; r++) {
    await guessAt(page, 0.5, 0.5);
    await page.locator('.next-btn').click();
  }
  await expect(page.locator('.summary h1')).toHaveText('Practice');
  await expect(page.locator('.share-preview')).toContainText('Unmapped practice');
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('unmapped') ?? '{}'));
  expect(Object.keys(stored.daily ?? {})).toHaveLength(0);
  expect(stored.practice.played).toBe(1);
});
