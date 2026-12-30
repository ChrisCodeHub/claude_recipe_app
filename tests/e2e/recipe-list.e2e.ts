import { expect, test, type Page } from '@playwright/test';
import { listedRecipe } from './listedRecipe.ts';

const LONG = 'Slow-braised short ribs with celeriac mash and crispy shallots '
  .repeat(4)
  .trim();

function summary(id: number, title = `Recipe ${id}`) {
  return {
    id,
    title,
    servings: 6,
    prepMinutes: 50,
    cookMinutes: 150,
    photoFilename: null,
    tags: ['listed-tag'],
  };
}

/** Opens the list with these recipes, whatever is searched for. */
async function openList(page: Page, recipes: object[]): Promise<void> {
  await page.route(/\/api\/recipes(\?|$)/, (route) =>
    route.fulfill({ json: recipes }),
  );
  await page.goto('/');
  await expect(rows(page)).toHaveCount(recipes.length);
}

function rows(page: Page) {
  return page.getByRole('list', { name: 'Recipes' }).getByRole('button');
}

for (const { width, columns } of [
  { width: 1280, columns: 3 },
  { width: 768, columns: 2 },
  { width: 360, columns: 1 },
]) {
  test(`fits ${columns} across at ${width} pixels`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await openList(
      page,
      [1, 2, 3, 4, 5].map((id) => summary(id)),
    );

    const lefts = await rows(page).evaluateAll((elements) =>
      elements.map((element) => element.getBoundingClientRect().left),
    );
    expect(new Set(lefts).size).toBe(columns);
  });
}

test('cuts a long title to two lines', async ({ page }) => {
  await openList(page, [summary(1, LONG)]);

  // Still read out in full
  await expect(listedRecipe(page, LONG)).toBeVisible();
  const title = listedRecipe(page, LONG).getByText(LONG);
  const lines = await title.evaluate(
    (element) =>
      element.clientHeight / parseFloat(getComputedStyle(element).lineHeight),
  );
  expect(lines).toBeCloseTo(2, 1);
});

test('shows tags and another heading only while filtering', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 640 });
  const tag = 'uninterrupted'.repeat(8);
  await openList(page, [{ ...summary(1), tags: [tag] }]);
  await expect(
    page.getByRole('heading', { name: 'All recipes' }),
  ).toBeVisible();
  await expect(rows(page)).toContainText('3 h 20 min · serves 6');
  await expect(rows(page)).not.toContainText(tag);

  const search = page.getByRole('searchbox', { name: 'Search recipes' });
  await search.fill('recipe');
  await expect(
    page.getByRole('heading', { name: 'Matching recipes' }),
  ).toBeVisible();
  await expect(rows(page)).toContainText(tag);
  const overflow = await page
    .locator('html')
    .evaluate((html) => html.scrollWidth - html.clientWidth);
  expect(overflow).toBe(0);

  await search.fill('');
  await expect(
    page.getByRole('heading', { name: 'All recipes' }),
  ).toBeVisible();
  await expect(rows(page)).not.toContainText(tag);
});

test('offers Add recipe in the header of the list only', async ({ page }) => {
  await page.goto('/');
  const add = page
    .getByRole('banner')
    .getByRole('button', { name: 'Add recipe' });
  await add.click();

  await expect(page.getByLabel('Title')).toBeFocused();
  await expect(add).toBeHidden();
});
