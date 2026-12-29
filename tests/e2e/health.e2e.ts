import { expect, test, type Page } from '@playwright/test';

const HEALTH_URL = '**/api/health';

function icon(page: Page, name: string) {
  return page.getByRole('img', { name, exact: true });
}

function countAnimations(page: Page): Promise<number> {
  return icon(page, 'API online').evaluate(
    (svg) => svg.getAnimations({ subtree: true }).length,
  );
}

test('shows a pulsing icon when the API is online', async ({ page }) => {
  await page.goto('/');

  await expect(icon(page, 'API online')).toBeVisible();
  expect(await countAnimations(page)).toBe(1);
});

test('does not pulse when the device reduces motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');

  await expect(icon(page, 'API online')).toBeVisible();
  expect(await countAnimations(page)).toBe(0);
});

test('shows an unanswered check as offline after a wait', async ({ page }) => {
  await page.route(HEALTH_URL, () => {});
  await page.goto('/');

  await expect(icon(page, 'Checking the API')).toBeVisible();
  await expect(icon(page, 'API offline')).toBeVisible({ timeout: 10_000 });
});

test('shows an error status as offline', async ({ page }) => {
  await page.route(HEALTH_URL, (route) =>
    route.fulfill({ status: 500, json: { status: 'ok' } }),
  );
  await page.goto('/');

  await expect(icon(page, 'API offline')).toBeVisible();
});

test('shows an unexpected response as offline', async ({ page }) => {
  await page.route(HEALTH_URL, (route) =>
    route.fulfill({ json: { status: 'something else' } }),
  );
  await page.goto('/');

  await expect(icon(page, 'API offline')).toBeVisible();
});

test('notices the API going offline and coming back', async ({ page }) => {
  await page.clock.install();
  await page.goto('/');
  await expect(icon(page, 'API online')).toBeVisible();

  await page.route(HEALTH_URL, (route) => route.abort());
  await page.clock.runFor(30_000);
  await expect(icon(page, 'API offline')).toBeVisible();

  // Returning to the tab checks straight away
  await page.unroute(HEALTH_URL);
  await page.evaluate(() =>
    document.dispatchEvent(new Event('visibilitychange')),
  );
  await expect(icon(page, 'API online')).toBeVisible();
});
