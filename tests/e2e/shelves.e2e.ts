import { expect, test, type Page } from '@playwright/test';
import { listedRecipe } from './listedRecipe.ts';

// The tests share one database, so the recipes are made up in each test

function summary(id: number, tags: string[] = []) {
  return {
    id,
    title: `Recipe ${id}`,
    servings: 6,
    prepMinutes: 15,
    cookMinutes: 60,
    photoFilename: null,
    tags,
  };
}

// Newest first, as the API lists them
const RECIPES = [
  summary(8),
  summary(7, ['quick']),
  summary(6, ['quick', 'baking']),
  summary(5, ['quick']),
  summary(4, ['quick', 'baking']),
  summary(3, ['quick', 'baking']),
  summary(2, ['rare']),
  summary(1, ['rare']),
];

/** Opens the list, which the made-up API narrows by tag but not by text. */
async function openList(page: Page, recipes = RECIPES): Promise<void> {
  await page.route(/\/api\/recipes(\?|$)/, (route) => {
    const tag = new URL(route.request().url()).searchParams.get('tag');
    return route.fulfill({
      json: recipes.filter(({ tags }) => !tag || tags.includes(tag)),
    });
  });
  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: 'All recipes' }),
  ).toBeVisible();
}

function newest(page: Page) {
  return page.getByRole('region', { name: 'Newest recipe' });
}

function shelf(page: Page, tag: string) {
  return page.getByRole('region', { name: tag, exact: true });
}

function shelfRecipes(page: Page, tag: string) {
  return shelf(page, tag).getByRole('list').getByRole('button');
}

function searchBox(page: Page) {
  return page.getByRole('searchbox', { name: 'Search recipes' });
}

async function expectNoSidewaysScroll(page: Page): Promise<void> {
  const overflow = await page
    .locator('html')
    .evaluate((html) => html.scrollWidth - html.clientWidth);
  expect(overflow).toBe(0);
}

test('shows the newest recipe, and opens it', async ({ page }) => {
  await openList(page);
  await page.route('**/api/recipes/8', (route) =>
    route.fulfill({ json: { ...summary(8), ingredients: [], steps: [] } }),
  );

  const button = newest(page).getByRole('button');
  await expect(button).toContainText('Recipe 8');
  await expect(button).toContainText('1 h 15 min · serves 6');
  // The main list still has every recipe
  await expect(listedRecipe(page, 'Recipe')).toHaveCount(RECIPES.length);

  await button.click();
  await expect(page.getByRole('heading', { name: 'Recipe 8' })).toBeVisible();
});

test('shows a shelf for each tag with enough recipes', async ({ page }) => {
  await openList(page);

  // Four at most, newest first
  await expect(shelfRecipes(page, 'quick')).toHaveText([
    /^Recipe 7/,
    /^Recipe 6/,
    /^Recipe 5/,
    /^Recipe 4/,
  ]);
  await expect(shelfRecipes(page, 'baking')).toHaveCount(3);
  await expect(shelf(page, 'rare')).toHaveCount(0);
});

test('shows neither when there are no recipes', async ({ page }) => {
  await page.route(/\/api\/recipes(\?|$)/, (route) =>
    route.fulfill({ json: [] }),
  );
  await page.goto('/');

  await expect(page.getByText('No recipes yet')).toBeVisible();
  await expect(page.getByRole('region')).toHaveCount(0);
});

test('hides both while searching, and keeps the focus', async ({ page }) => {
  await openList(page);
  await searchBox(page).click();
  await page.keyboard.type('rec');

  await expect(newest(page)).toBeHidden();
  await expect(shelf(page, 'quick')).toBeHidden();
  await expect(searchBox(page)).toBeFocused();
  await expect(searchBox(page)).toBeInViewport();
  await page.keyboard.type('ipe');
  await expect(searchBox(page)).toHaveValue('recipe');

  await searchBox(page).fill('');
  await expect(newest(page)).toBeVisible();
  await expect(shelf(page, 'quick')).toBeVisible();
  await expect(searchBox(page)).toBeFocused();
});

test('filters by the tag of a shelf with See all', async ({ page }) => {
  await openList(page);
  await page.getByRole('button', { name: 'See all baking' }).click();

  const heading = page.getByRole('heading', { name: 'Matching recipes' });
  await expect(heading).toBeFocused();
  await expect(heading).toBeInViewport();
  await expect(listedRecipe(page, 'Recipe')).toHaveCount(3);
  await expect(newest(page)).toBeHidden();
  await expect(
    page
      .getByRole('group', { name: 'Filter by tag' })
      .getByRole('button', { pressed: true }),
  ).toHaveText(/^baking/);
});

test('leaves the focus alone after See all fails', async ({ page }) => {
  await openList(page);
  await page.route(/\?tag=baking$/, (route) => route.abort());
  await page.getByRole('button', { name: 'See all baking' }).click();
  await expect(page.getByRole('alert')).toContainText('couldn’t be loaded');

  await searchBox(page).fill('recipe');
  await expect(
    page.getByRole('heading', { name: 'Matching recipes' }),
  ).toBeVisible();
  await expect(searchBox(page)).toBeFocused();
});

test('puts the newest photo beside its title on a desktop', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openList(page);
  const photo = await newest(page).locator('svg').boundingBox();
  const title = await newest(page).getByText('Recipe 8').boundingBox();

  expect(title?.x).toBeGreaterThan((photo?.x ?? 0) + (photo?.width ?? 0));
});

test('scrolls only the shelves on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  const long = 'unbreakable'.repeat(10);
  await openList(
    page,
    [4, 3, 2, 1].map((id) => ({ ...summary(id, [long]), title: long })),
  );

  const photo = await newest(page).locator('svg').boundingBox();
  const title = await newest(page).getByText(long).boundingBox();
  expect(title?.y).toBeGreaterThan((photo?.y ?? 0) + (photo?.height ?? 0));

  const hidden = await shelf(page, long)
    .getByRole('list')
    .evaluate((list) => list.scrollWidth - list.clientWidth);
  expect(hidden).toBeGreaterThan(0);
  // Part of the third recipe shows, as a hint that there are more
  const third = await shelfRecipes(page, long).nth(2).boundingBox();
  expect(third?.x).toBeLessThan(340);
  await expectNoSidewaysScroll(page);
});
