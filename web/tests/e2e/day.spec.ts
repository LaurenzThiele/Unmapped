import { expect, test, type Page } from '@playwright/test';

// Puzzle #2 (the day after launch), fixed so the test does not depend on today's date.
const DAY_TWO = new Date(2026, 11, 17, 10, 0, 0);

function seenTutorial(): void {
  if (!localStorage.getItem('unmapped')) localStorage.setItem('unmapped', JSON.stringify({ version: 3, tutorialSeen: true }));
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

test('play a full day, reload, and share', async ({ page }, info) => {
  const errors = watchErrors(page);
  await page.clock.setFixedTime(DAY_TWO);
  await page.addInitScript(seenTutorial);
  await page.goto('./');
  await expect(page.locator('.day-no')).toHaveText('#2');
  await page.getByRole('link', { name: 'Play today’s clues' }).click();

  for (let round = 1; round <= 5; round++) {
    await expect(page.locator('.clue-meta')).toContainText(`Round ${round} of 5`);
    await expect(page.locator('.clue-svg')).toBeVisible();
    if (round === 2) {
      await page.locator('.hint-btn').click();
      await expect(page.locator('.opt:disabled')).toHaveCount(2);
      if (info.project.name === 'desktop') {
        // a hint survives a reload mid-round
        await page.reload();
        await expect(page.locator('.opt:disabled')).toHaveCount(2);
        await expect(page.locator('.hint-btn')).toHaveCount(0);
      }
    }
    await page.locator('.opt:not(:disabled)').first().click();
    await expect(page.locator('.verdict')).toBeVisible();
    await expect(page.locator('.tip h4').first()).toHaveText('How to spot it');
    await expect(page.locator('.tip-link')).toHaveAttribute('href', /plonkit\.net/);
    await expect(page.locator('.opt.is-answer')).toHaveCount(1);
    await page.locator('.next-btn').click();
  }

  await expect(page.locator('.summary')).toBeVisible();
  const preview = await page.locator('.share-preview').textContent();
  expect(preview).toMatch(/^🌍 Unmapped #2 · \d+\/10\n(?:🟩|🟨|🟥){5}\n/u);
  await expect(page.locator('.row')).toHaveCount(5);

  await page.reload();
  await expect(page.locator('.summary')).toBeVisible();
  await page.goto('./#/');
  await expect(page.getByRole('link', { name: 'See today’s result' })).toBeVisible();

  if (info.project.name === 'desktop') {
    await page.goto('./#/play');
    await page.getByRole('button', { name: 'Share result' }).click();
    await expect(page.locator('.toast')).toContainText('copied');
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(preview);
  }

  await page.goto('./#/book');
  await expect(page.locator('.book-sub')).toContainText('5 of');
  await page.locator('button.book-item').first().click();
  await expect(page.locator('dialog .tip')).toBeVisible();
  expect(errors).toEqual([]);
});

test('practice filters by clue type and keeps going', async ({ page }) => {
  const errors = watchErrors(page);
  await page.clock.setFixedTime(DAY_TWO);
  await page.addInitScript(seenTutorial);
  await page.goto('./#/practice/plate');
  for (let i = 0; i < 3; i++) {
    await expect(page.locator('.clue-kind')).toHaveText('Licence plates');
    await page.locator('.opt').first().click();
    await expect(page.locator('.verdict')).toBeVisible();
    await page.locator('.next-btn').click();
  }
  await page.getByRole('link', { name: 'Road signs' }).click();
  await expect(page.locator('.clue-kind')).toHaveText('Road signs');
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
