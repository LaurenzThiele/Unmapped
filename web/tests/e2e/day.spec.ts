import { expect, test, type Page } from '@playwright/test';

// Puzzle #2 (the day after launch), fixed so the test does not depend on today's date.
const DAY_TWO = new Date(2026, 11, 17, 10, 0, 0);

function seenTutorial(): void {
  if (!localStorage.getItem('unmapped')) localStorage.setItem('unmapped', JSON.stringify({ version: 5, tutorialSeen: true }));
}

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  return errors;
}

test('a first visit shows the tutorial once', async ({ page }) => {
  await page.clock.setFixedTime(DAY_TWO);
  await page.goto('./');
  await expect(page.getByRole('dialog', { name: 'How to play' })).toBeVisible();
  await page.getByRole('button', { name: 'Let’s play' }).click();
  await page.reload();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

/** The mystery country of puzzle #2, read by giving up in a throwaway context. */
async function answerOfDayTwo(browser: import('@playwright/test').Browser, baseURL: string): Promise<string> {
  const ctx = await browser.newContext({ baseURL });
  const p = await ctx.newPage();
  await p.clock.setFixedTime(DAY_TWO);
  await p.addInitScript(seenTutorial);
  await p.goto('./#/play');
  // pass every guess: four with the button, the last with Enter in the empty box
  for (let i = 0; i < 4; i++) await p.getByRole('button', { name: 'Show next clue' }).click();
  await expect(p.locator('.clue-meta')).toContainText('Clue 5 of');
  await p.getByRole('combobox').press('Enter');
  const name = (await p.locator('.result-stamp b').textContent()) ?? '';
  await ctx.close();
  return name;
}

test('find the mystery country: a miss shows distance and the next clue, a hit stamps the passport', async ({ page, browser, baseURL }, info) => {
  const errors = watchErrors(page);
  const answer = await answerOfDayTwo(browser, baseURL!);
  const miss = answer === 'Brazil' ? 'Japan' : 'Brazil';
  await page.clock.setFixedTime(DAY_TWO);
  await page.addInitScript(seenTutorial);
  await page.goto('./');
  await expect(page.locator('.day-no')).toHaveText('#2');
  await page.getByRole('link', { name: 'Start today’s mystery' }).click();
  const input = page.getByRole('combobox', { name: 'Your guess: a country' });
  await expect(page.locator('.clue-meta')).toContainText('Clue 1 of');
  await expect(page.locator('.clue-svg')).toBeVisible();

  // a wrong guess, typed and picked from the list
  await input.fill(miss.slice(0, 4));
  await page.getByRole('option', { name: miss }).click();
  await expect(page.locator('.g-row')).toHaveCount(1);
  await expect(page.locator('.g-row .g-km')).toContainText('km');
  await expect(page.locator('.clue-meta')).toContainText('Clue 2 of');
  await expect(page.locator('.tries')).toHaveText('4 guesses left');
  // the same country twice is refused
  await input.fill(miss);
  await input.press('Enter');
  await expect(page.locator('.guess-status')).toHaveText('You already tried that one.');
  await expect(page.locator('.g-row')).toHaveCount(1);

  if (info.project.name === 'desktop') {
    // a guess survives a reload, and the first clue can be looked at again
    await page.reload();
    await expect(page.locator('.g-row')).toHaveCount(1);
    await expect(page.locator('.clue-meta')).toContainText('Clue 2 of');
    await page.getByRole('button', { name: 'Show clue 1' }).click();
    await expect(page.locator('.clue-meta')).toContainText('Clue 1 of');
  }

  await input.fill(answer);
  await input.press('Enter');
  await expect(page.locator('.result-title')).toHaveText('Found it in 2');
  await expect(page.locator('.result-stamp')).toContainText(answer);
  await expect(page.locator('.tip').first()).toBeVisible();
  await expect(page.locator('.tip-link').first()).toHaveAttribute('href', /plonkit\.net/);

  await page.reload();
  await expect(page.locator('.result-title')).toHaveText('Found it in 2');
  await page.goto('./#/');
  await expect(page.getByRole('link', { name: 'See today’s result' })).toBeVisible();

  if (info.project.name === 'desktop') {
    await page.goto('./#/play');
    await page.getByRole('button', { name: 'Share your result' }).click();
    await expect(page.locator('.toast')).toContainText('copied');
    const text = await page.evaluate(() => navigator.clipboard.readText());
    expect(text).toMatch(/^Unmapped #2 🚐 2\/5\n(🟥|🟨) [↑↗→↘↓↙←↖] [\d,]+ km\n🟩\nlaurenzthiele\.github\.io\/Unmapped$/u);
    expect(text).not.toContain(answer);
  }

  await page.goto('./#/passport');
  await expect(page.getByRole('heading', { name: 'Passport' })).toBeVisible();
  await expect(page.locator('.book-sub').first()).toContainText('1 of');
  await page.getByRole('button', { name: `${answer}, Insider: show its clues` }).click();
  await expect(page.locator('dialog .tip').first()).toBeVisible();
  expect(errors).toEqual([]);
});

test('five misses end the day without a stamp', async ({ page }) => {
  const errors = watchErrors(page);
  await page.clock.setFixedTime(DAY_TWO);
  await page.addInitScript(seenTutorial);
  await page.goto('./#/play');
  const input = page.getByRole('combobox', { name: 'Your guess: a country' });
  const answerless = ['Vatican City', 'Nauru', 'Tuvalu', 'Palau', 'San Marino', 'Monaco', 'Liechtenstein'];
  let made = 0;
  for (const name of answerless) {
    if (made === 5 || (await page.locator('.result').count())) break;
    await input.fill(name);
    await input.press('Enter');
    made++;
  }
  await expect(page.locator('.result-title')).toHaveText('Not this time');
  await page.goto('./#/passport');
  await expect(page.locator('.book-sub').first()).toContainText('0 of');
  expect(errors).toEqual([]);
});

test('practice: two tries, skip or show the answer, filter by clue type', async ({ page }) => {
  const errors = watchErrors(page);
  await page.clock.setFixedTime(DAY_TWO);
  await page.addInitScript(seenTutorial);
  await page.goto('./#/practice/plate');
  for (let i = 0; i < 3; i++) {
    // Enter in the empty box skips, like the button
    if (i === 2) await page.getByRole('combobox').press('Enter');
    else await page.getByRole('button', { name: 'Skip' }).click();
    await expect(page.locator('.tip-type')).toHaveText('Licence plates');
    await page.locator('.next-btn').click();
  }
  // a wrong answer: "Try again", and Skip turns into Show answer
  const box = page.getByRole('combobox');
  const plateOf = (await page.locator('.clue-art').innerHTML()).includes('NL') ? 'Japan' : 'Netherlands';
  await box.fill(plateOf);
  await box.press('Enter');
  if (await page.locator('.verdict').count()) await page.locator('.next-btn').click();
  else {
    await expect(page.locator('.guess-status')).toHaveText('Try again');
    await page.getByRole('button', { name: 'Show answer' }).click();
    await expect(page.locator('.verdict')).toBeVisible();
    await page.locator('.next-btn').click();
  }
  await page.getByRole('link', { name: 'Road signs' }).click();
  await page.getByRole('button', { name: 'Skip' }).click();
  await expect(page.locator('.tip-type')).toHaveText('Road signs');
  expect(errors).toEqual([]);
});

test('settings switch to dark mode and colour-blind squares', async ({ page }) => {
  await page.clock.setFixedTime(DAY_TWO);
  await page.addInitScript(seenTutorial);
  await page.goto('./');
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Dark' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('button', { name: 'Colour-blind' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-palette', 'colourblind');
});

test('dev tools skip to the next mystery and back; ?dev=off hides them', async ({ page }) => {
  await page.clock.setFixedTime(DAY_TWO);
  await page.addInitScript(seenTutorial);
  await page.goto('./');
  await expect(page.locator('.day-no')).toHaveText('#2');
  await page.getByRole('button', { name: 'Skip to next mystery' }).click();
  await expect(page.locator('.day-no')).toHaveText('#3');
  await expect(page.locator('.dev-label')).toHaveText('Dev: 1 day ahead');
  await page.getByRole('button', { name: 'Skip to next mystery' }).click();
  await expect(page.locator('.day-no')).toHaveText('#4');
  await page.getByRole('button', { name: 'Back to today' }).click();
  await expect(page.locator('.day-no')).toHaveText('#2');
  await page.goto('./?dev=off#/');
  await expect(page.locator('.dev-bar')).toHaveCount(0);
  await expect(page.locator('.day-no')).toHaveText('#2');
  await page.goto('./?dev#/');
  await expect(page.locator('.dev-bar')).toHaveCount(1);
});

test('a save from the five-stop game opens, keeps the streak and starts the mystery', async ({ page }) => {
  const errors = watchErrors(page);
  await page.clock.setFixedTime(DAY_TWO);
  const save = { version: 4, tutorialSeen: true, daily: { 1: { n: 1, done: true, first: null, answers: [] } }, stamps: { DK: '2026-12-16' } };
  await page.addInitScript((s) => {
    if (!localStorage.getItem('unmapped')) localStorage.setItem('unmapped', JSON.stringify(s));
  }, save);
  await page.goto('./');
  await expect(page.getByRole('link', { name: 'Start today’s mystery' })).toBeVisible();
  await page.goto('./#/play');
  await page.getByRole('combobox', { name: 'Your guess: a country' }).fill('Nauru');
  await page.keyboard.press('Enter');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('unmapped')!));
  expect(saved.version).toBe(5);
  expect(saved.daily[1]).toMatchObject({ legacy: true, done: true });
  expect(saved.stamps).toEqual({});
  expect(errors).toEqual([]);
});

test('reset all progress asks twice, then starts fresh', async ({ page }) => {
  await page.clock.setFixedTime(DAY_TWO);
  await page.addInitScript(seenTutorial);
  await page.goto('./#/play');
  await page.getByRole('combobox', { name: 'Your guess: a country' }).fill('Nauru');
  await page.keyboard.press('Enter');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('unmapped')!).daily[2].guesses.length)).toBe(1);
  await page.goto('./');
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Reset all progress' }).click();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('unmapped')!).daily[2].guesses.length)).toBe(1);
  await page.getByRole('button', { name: 'Tap again to erase everything' }).click();
  await page.waitForURL(/#\/$/);
  await expect(page.locator('.play-btn')).toHaveText('Start today’s mystery');
});
