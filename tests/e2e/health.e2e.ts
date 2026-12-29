import { expect, test } from '@playwright/test';

const HEALTH_URL = '**/api/health';

test('shows the API as connected', async ({ page }) => {
  await page.goto('/');

  await expect(page.getByRole('heading', { name: 'Recipes' })).toBeVisible();
  await expect(page.getByRole('alert')).toHaveText(/^Connected/);
});

test('shows a message while checking the API', async ({ page }) => {
  // Never answered, so the page keeps waiting
  await page.route(HEALTH_URL, () => {});
  await page.goto('/');

  await expect(page.getByRole('alert')).toHaveText(/^Checking/);
});

test('shows the API as unavailable when it cannot be reached', async ({
  page,
}) => {
  await page.route(HEALTH_URL, (route) => route.abort());
  await page.goto('/');

  await expect(page.getByRole('alert')).toContainText('unavailable');
});

test('shows the API as unavailable after an error status', async ({ page }) => {
  await page.route(HEALTH_URL, (route) =>
    route.fulfill({ status: 500, json: { status: 'ok' } }),
  );
  await page.goto('/');

  await expect(page.getByRole('alert')).toContainText('unavailable');
});

test('shows the API as unavailable after an unexpected response', async ({
  page,
}) => {
  await page.route(HEALTH_URL, (route) =>
    route.fulfill({ json: { status: 'something else' } }),
  );
  await page.goto('/');

  await expect(page.getByRole('alert')).toContainText('unavailable');
});

test('fits a phone screen without scrolling sideways', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  // The unavailable message is the longest
  await page.route(HEALTH_URL, (route) => route.abort());
  await page.goto('/');
  await expect(page.getByRole('alert')).toContainText('unavailable');

  const overflow = await page
    .locator('html')
    .evaluate((html) => html.scrollWidth - html.clientWidth);
  expect(overflow).toBe(0);
});
