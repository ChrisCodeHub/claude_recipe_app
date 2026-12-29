import { expect, test, type Page } from '@playwright/test';

// The tests share one database, so each uses its own recipe titles
const RECIPES_URL = '**/api/recipes';

async function openForm(page: Page): Promise<void> {
  await page.goto('/');
  await page.getByRole('button', { name: 'Add recipe' }).click();
}

async function fillRequired(page: Page, title: string): Promise<void> {
  await page.getByLabel('Title').fill(title);
  await page.getByLabel('Ingredients').fill('2 eggs\n\n  salt to taste');
  await page.getByLabel('Steps').fill('Beat\nFry\n');
}

async function expectNoSidewaysScroll(page: Page): Promise<void> {
  const overflow = await page
    .locator('html')
    .evaluate((html) => html.scrollWidth - html.clientWidth);
  expect(overflow).toBe(0);
}

test('adds a recipe and lists it', async ({ page }) => {
  await openForm(page);
  await fillRequired(page, 'Omelette');
  await page.getByLabel('Servings').fill('2');
  await page.getByLabel('Preparation').fill('5');
  await page.getByLabel('Cooking').fill('10');

  const request = page.waitForRequest(
    (req) => req.url().endsWith('/api/recipes') && req.method() === 'POST',
  );
  await page.getByRole('button', { name: 'Save recipe' }).click();
  expect((await request).postDataJSON()).toEqual({
    title: 'Omelette',
    servings: 2,
    prepMinutes: 5,
    cookMinutes: 10,
    ingredients: ['2 eggs', '  salt to taste'],
    steps: ['Beat', 'Fry'],
  });

  const recipe = page.getByRole('listitem').filter({ hasText: 'Omelette' });
  await expect(recipe).toContainText('Serves 2 · Prep 5 min · Cook 10 min');

  await page.reload();
  await expect(recipe).toBeVisible();
});

test('explains what is missing or invalid', async ({ page }) => {
  await openForm(page);
  await page.getByLabel('Servings').fill('a few');
  await page.getByLabel('Cooking').fill('-5');
  await page.getByRole('button', { name: 'Save recipe' }).click();

  await expect(page.getByLabel('Title')).toBeFocused();
  await expect(page.getByLabel('Title')).toHaveAccessibleDescription(
    'Enter a title',
  );
  await expect(page.getByLabel('Servings')).toHaveAccessibleDescription(
    'Enter a whole number, 1 or more',
  );
  await expect(page.getByLabel('Cooking')).toHaveAccessibleDescription(
    'Enter a whole number, 0 or more',
  );
  await expect(page.getByLabel('Ingredients')).toHaveAccessibleDescription(
    'Enter at least one ingredient',
  );
  await expect(page.getByLabel('Steps')).toHaveAccessibleDescription(
    'Enter at least one step',
  );
});

test('keeps the typed text when saving fails', async ({ page }) => {
  await openForm(page);
  await fillRequired(page, 'Pancakes');
  await page.route(RECIPES_URL, (route) => route.abort());
  await page.getByRole('button', { name: 'Save recipe' }).click();

  await expect(page.getByRole('alert')).toContainText('couldn’t be saved');
  await expect(page.getByLabel('Title')).toHaveValue('Pancakes');
  await expect(page.getByLabel('Steps')).toHaveValue('Beat\nFry\n');

  await page.unroute(RECIPES_URL);
  await page.getByRole('button', { name: 'Save recipe' }).click();
  await expect(
    page.getByRole('listitem').filter({ hasText: 'Pancakes' }),
  ).toBeVisible();
});

test('returns to the list without saving when cancelled', async ({ page }) => {
  await openForm(page);
  await fillRequired(page, 'Never saved');
  await page.getByRole('button', { name: 'Cancel' }).click();

  await expect(page.getByRole('button', { name: 'Add recipe' })).toBeVisible();
  await expect(page.getByText('Loading recipes…')).toBeHidden();
  await expect(page.getByText('Never saved')).toBeHidden();
});

test('says when there are no recipes', async ({ page }) => {
  await page.route(RECIPES_URL, (route) => route.fulfill({ json: [] }));
  await page.goto('/');

  await expect(page.getByText('No recipes yet')).toBeVisible();
});

test('can try again when the list fails to load', async ({ page }) => {
  await page.route(RECIPES_URL, (route) => route.abort());
  await page.goto('/');
  await expect(page.getByRole('alert')).toContainText('couldn’t be loaded');

  await page.unroute(RECIPES_URL);
  await page.route(RECIPES_URL, (route) => route.fulfill({ json: [] }));
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText('No recipes yet')).toBeVisible();
});

test('fits a phone screen without scrolling sideways', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  const title = 'Unbreakable'.repeat(10);
  await page.route(RECIPES_URL, (route) =>
    route.fulfill({
      json: [{ id: 1, title, servings: 4, prepMinutes: 100, cookMinutes: 100 }],
    }),
  );
  await page.goto('/');
  await expect(page.getByText(title)).toBeVisible();
  await expectNoSidewaysScroll(page);

  await page.getByRole('button', { name: 'Add recipe' }).click();
  await expect(page.getByLabel('Title')).toBeVisible();
  await expectNoSidewaysScroll(page);
});
