import { expect, test, type Page } from '@playwright/test';

// Puzzle #2 (the day after launch), fixed so the test does not depend on today's date.
const DAY_TWO = new Date(2026, 11, 17, 10, 0, 0);

function seenTutorial(): void {
  if (!localStorage.getItem('unmapped')) localStorage.setItem('unmapped', JSON.stringify({ version: 4, tutorialSeen: true }));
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

/** The five answers of puzzle #2, read by giving up on every stop in a throwaway context. */
async function answersOfDayTwo(browser: import('@playwright/test').Browser, baseURL: string): Promise<string[]> {
  const ctx = await browser.newContext({ baseURL });
  const p = await ctx.newPage();
  await p.clock.setFixedTime(DAY_TWO);
  await p.addInitScript(seenTutorial);
  await p.goto('./#/play');
  const names: string[] = [];
  for (let i = 0; i < 5; i++) {
    await p.getByRole('button', { name: 'I don’t know' }).click();
    const text = (await p.locator('.verdict b').textContent()) ?? '';
    names.push(text.replace(/^It was /, ''));
    await p.locator('.next-btn').click();
  }
  await ctx.close();
  return names;
}

test('play a full day, reload, and share', async ({ page, browser, baseURL }, info) => {
  const errors = watchErrors(page);
  const answers = await answersOfDayTwo(browser, baseURL!);
  await page.clock.setFixedTime(DAY_TWO);
  await page.addInitScript(seenTutorial);
  await page.goto('./');
  await expect(page.locator('.day-no')).toHaveText('#2');
  await page.getByRole('link', { name: 'Start today’s trip' }).click();
  const input = page.getByRole('combobox', { name: 'Your answer: a country' });

  for (let stop = 1; stop <= 5; stop++) {
    const answer = answers[stop - 1];
    await expect(page.locator('.clue-meta')).toContainText(`Stop ${stop} of 5`);
    await expect(page.locator('.clue-svg')).toBeVisible();
    if (stop === 1) {
      // typed and picked from the list, right first time
      await input.fill(answer.slice(0, 4));
      await expect(page.getByRole('option', { name: answer })).toBeVisible();
      await page.getByRole('option', { name: answer }).click();
      await expect(page.locator('.verdict')).toContainText('Right, first try');
    } else if (stop === 2) {
      // a wrong first guess, then the right one on the second try
      await input.fill('Vatican');
      await input.press('Enter');
      await expect(page.locator('.miss-chip')).toContainText('Vatican');
      if (info.project.name === 'desktop') {
        // the used try survives a reload mid-round
        await page.reload();
        await expect(page.locator('.miss-chip')).toContainText('Vatican');
        await expect(page.locator('.tries')).toContainText('Last try');
      }
      await input.fill(answer);
      await input.press('Enter');
      await expect(page.locator('.verdict')).toContainText('second try');
    } else {
      await page.getByRole('button', { name: 'I don’t know' }).click();
      await expect(page.locator('.verdict')).toContainText(`It was ${answer}`);
    }
    await expect(page.locator('.tip h4').first()).toHaveText('How to spot it');
    await expect(page.locator('.tip-link')).toHaveAttribute('href', /plonkit\.net/);
    await page.locator('.next-btn').click();
  }

  await expect(page.locator('.summary')).toBeVisible();
  await expect(page.locator('.total-num')).toHaveText('3');
  await expect(page.locator('.row')).toHaveCount(5);
  await expect(page.locator('.road .stop.done')).toHaveCount(5);

  await page.reload();
  await expect(page.locator('.summary')).toBeVisible();
  await page.goto('./#/');
  await expect(page.getByRole('link', { name: 'See today’s trip' })).toBeVisible();

  if (info.project.name === 'desktop') {
    await page.goto('./#/play');
    await page.getByRole('button', { name: 'Share your trip' }).click();
    await expect(page.locator('.toast')).toContainText('copied');
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('Unmapped #2: 3/10\n🟩🟨🟥🟥🟥\nlaurenzthiele.github.io/Unmapped');
  }

  await page.goto('./#/passport');
  await expect(page.getByRole('heading', { name: 'Passport' })).toBeVisible();
  await page.locator('.c-row', { hasText: answers[0] }).first().click();
  await page.locator('dialog button.book-item').first().click();
  await expect(page.locator('dialog .tip')).toBeVisible();
  expect(errors).toEqual([]);
});

test('practice filters by clue type and keeps going', async ({ page }) => {
  const errors = watchErrors(page);
  await page.clock.setFixedTime(DAY_TWO);
  await page.addInitScript(seenTutorial);
  await page.goto('./#/practice/plate');
  for (let i = 0; i < 3; i++) {
    await expect(page.locator('.clue-meta')).toContainText('licence plates');
    await page.getByRole('button', { name: 'I don’t know' }).click();
    await expect(page.locator('.verdict')).toBeVisible();
    await page.locator('.next-btn').click();
  }
  await page.getByRole('link', { name: 'Road signs' }).click();
  await expect(page.locator('.clue-meta')).toContainText('road signs');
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

test('dev tools skip to the next trip and back; ?dev=off hides them', async ({ page }) => {
  await page.clock.setFixedTime(DAY_TWO);
  await page.addInitScript(seenTutorial);
  await page.goto('./');
  await expect(page.locator('.day-no')).toHaveText('#2');
  await page.getByRole('button', { name: 'Skip to next trip' }).click();
  await expect(page.locator('.day-no')).toHaveText('#3');
  await expect(page.locator('.dev-label')).toHaveText('Dev: 1 day ahead');
  await page.getByRole('button', { name: 'Skip to next trip' }).click();
  await expect(page.locator('.day-no')).toHaveText('#4');
  await page.getByRole('button', { name: 'Back to today' }).click();
  await expect(page.locator('.day-no')).toHaveText('#2');
  await page.goto('./?dev=off#/');
  await expect(page.locator('.dev-bar')).toHaveCount(0);
  await expect(page.locator('.day-no')).toHaveText('#2');
  await page.goto('./?dev#/');
  await expect(page.locator('.dev-bar')).toHaveCount(1);
});

test('a trip saved before some of its clues were retired still shows all five stops', async ({ page }) => {
  const errors = watchErrors(page);
  await page.clock.setFixedTime(DAY_TWO);
  const a = (clue: string, guesses: string[], correct: boolean, points: number) => ({ clue, guesses, correct, points });
  const save = {
    version: 4,
    tutorialSeen: true,
    daily: {
      2: {
        n: 2,
        done: true,
        first: null,
        // drive-ie and sign-us-diamond are retired clues
        answers: [a('drive-ie', ['IE'], true, 2), a('script-kr', ['KR'], true, 2), a('sign-us-diamond', ['CA', 'AU'], false, 0), a('script-th', ['TH'], true, 2), a('plate-nl', ['NL'], true, 2)],
      },
    },
  };
  await page.addInitScript((s) => {
    if (!localStorage.getItem('unmapped')) localStorage.setItem('unmapped', JSON.stringify(s));
  }, save);
  await page.goto('./#/play');
  await expect(page.locator('.row')).toHaveCount(5);
  await expect(page.locator('.row').first()).toContainText('Ireland');
  await expect(page.locator('.row').nth(2)).toContainText('United States');
  await expect(page.locator('.road .stop.done')).toHaveCount(5);
  await expect(page.locator('.road .stop.done').first()).toHaveAttribute('aria-label', /right/);
  await expect(page.locator('.road .stop.done').nth(2)).toHaveAttribute('aria-label', /missed/);
  await expect(page.locator('.total-num')).toHaveText('8');
  expect(errors).toEqual([]);
});

test('reset all progress asks twice, then starts fresh', async ({ page }) => {
  await page.clock.setFixedTime(DAY_TWO);
  await page.addInitScript(seenTutorial);
  await page.goto('./#/play');
  await page.getByRole('button', { name: 'I don’t know' }).click();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('unmapped')!).daily[2].answers.length)).toBe(1);
  await page.goto('./');
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Reset all progress' }).click();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('unmapped')!).daily[2].answers.length)).toBe(1);
  await page.getByRole('button', { name: 'Tap again to erase everything' }).click();
  await page.waitForURL(/#\/$/);
  await expect(page.locator('.play-btn')).toHaveText('Start today’s trip');
});
