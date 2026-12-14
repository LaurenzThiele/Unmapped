import { expect, test } from '@playwright/test';

test('home page loads under the /Unmapped/ base path', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('h1')).toContainText('Unmapped');
});
