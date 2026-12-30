import { expect, test, type Page } from '@playwright/test';

// The tests share one database, so each uses its own words and tags

async function addRecipe(
  page: Page,
  title: string,
  { ingredient = 'salt', tags = [] as string[] } = {},
): Promise<void> {
  const res = await page.request.post('/api/recipes', {
    data: {
      title,
      ingredients: [
        {
          originalText: ingredient,
          quantity: null,
          unit: null,
          name: ingredient,
        },
      ],
      steps: ['Cook'],
      tags,
    },
  });
  expect(res.status()).toBe(201);
}

function searchBox(page: Page) {
  return page.getByRole('searchbox', { name: 'Search recipes' });
}

/** Finds the recipes listed, as one button each. */
function rows(page: Page) {
  return page.getByRole('list', { name: 'Recipes' }).getByRole('button');
}

/** Opens the tag picker, if it isn't open already. */
async function openPicker(page: Page) {
  const allTags = page.getByRole('button', { name: 'All tags' });
  if ((await allTags.getAttribute('aria-expanded')) === 'false') {
    await allTags.click();
  }
  return page.getByRole('combobox', { name: 'Find a tag' });
}

/** Chooses a tag in the picker, which works whether or not it has a button. */
async function chooseTag(page: Page, tag: string): Promise<void> {
  await (await openPicker(page)).fill(tag);
  await page.getByRole('option', { name: tag, exact: true }).click();
}

test('finds recipes as text is typed', async ({ page }) => {
  await addRecipe(page, 'Parsnip gratin');
  await addRecipe(page, 'Sunday roast', { ingredient: 'baby parsnips' });
  await page.goto('/');

  await searchBox(page).fill('PARSNIP');
  await expect(rows(page)).toHaveText([/^Sunday roast/, /^Parsnip gratin/]);
  await searchBox(page).fill('PARSNIP roast');
  await expect(rows(page)).toHaveText([/^Sunday roast/]);
  await expect(searchBox(page)).toBeFocused();

  await searchBox(page).fill('parsnip nothing');
  await expect(page.getByText('No recipes match')).toBeVisible();
  await searchBox(page).fill('');
  await expect(
    page.getByRole('button', { name: 'Parsnip gratin' }),
  ).toBeVisible();
});

test('ranks recipes by how many chosen tags they have', async ({ page }) => {
  // The best match is the oldest, so it is only first if ranked
  await addRecipe(page, 'Rank three', { tags: ['r-soup', 'r-quick', 'r-hot'] });
  await addRecipe(page, 'Rank two', { tags: ['r-soup', 'r-hot'] });
  await addRecipe(page, 'Rank one', { tags: ['r-soup'] });
  await page.goto('/');

  await chooseTag(page, 'r-soup');
  await expect(rows(page)).toHaveText([
    /^Rank one/,
    /^Rank two/,
    /^Rank three/,
  ]);
  await chooseTag(page, 'r-quick');
  await expect(rows(page)).toHaveText([/^Rank three/]);
  await chooseTag(page, 'r-hot');
  await expect(rows(page)).toHaveText([/^Rank three/, /^Rank two/]);
  await expect(page.getByText('at least two of these')).toBeVisible();

  // Each row shows its own tags
  await expect(rows(page).nth(1)).toContainText('r-hot');
  await expect(rows(page).nth(1)).toContainText('r-soup');
  await expect(rows(page).nth(1)).not.toContainText('r-quick');

  await searchBox(page).fill('two');
  await expect(rows(page)).toHaveText([/^Rank two/]);
});

test('keeps the filter until a recipe is added', async ({ page }) => {
  await addRecipe(page, 'Kept turnip', { tags: ['kept-tag'] });
  await addRecipe(page, 'Other turnip');
  await page.goto('/');
  await searchBox(page).fill('turnip');
  await chooseTag(page, 'kept-tag');
  await expect(rows(page)).toHaveText([/^Kept turnip/]);

  await rows(page).click();
  await page.getByRole('button', { name: 'Back to recipes' }).click();
  await expect(searchBox(page)).toHaveValue('turnip');
  await expect(rows(page)).toHaveText([/^Kept turnip/]);

  await page.getByRole('button', { name: 'Add recipe' }).click();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(rows(page)).toHaveText([/^Kept turnip/]);

  await page.getByRole('button', { name: 'Add recipe' }).click();
  await page.getByLabel('Title').fill('Unrelated swede');
  await page.getByLabel('Ingredients').fill('1 swede');
  await page.getByLabel('Steps').fill('Mash');
  await page.getByRole('button', { name: 'Review ingredients' }).click();
  await page.getByRole('button', { name: 'Save recipe' }).click();
  await expect(
    page.getByRole('button', { name: 'Unrelated swede' }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Other turnip' }),
  ).toBeVisible();
  await expect(searchBox(page)).toHaveValue('');
});

test('recovers when a later search succeeds', async ({ page }) => {
  await addRecipe(page, 'Celeriac slaw');
  await page.goto('/');
  await page.route(/search=celer$/, (route) => route.abort());
  await searchBox(page).fill('celer');
  await expect(page.getByRole('alert')).toContainText('couldn’t be loaded');

  await searchBox(page).fill('celeriac');
  await expect(rows(page)).toHaveText([/^Celeriac slaw/]);
  await expect(page.getByRole('alert')).toBeHidden();
});

test('says when the tags fail to load', async ({ page }) => {
  await page.route('**/api/tags', (route) => route.abort());
  await page.goto('/');
  await openPicker(page);

  await expect(page.getByText('The tags couldn’t be loaded')).toBeVisible();
});

test('fits a long chosen tag on a phone screen', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  const tag = 'uninterrupted'.repeat(8);
  await addRecipe(page, 'Narrow noodles', { tags: [tag] });
  await page.goto('/');
  await chooseTag(page, tag);
  await expect(rows(page)).toHaveText([/^Narrow noodles/]);

  const overflow = await page
    .locator('html')
    .evaluate((html) => html.scrollWidth - html.clientWidth);
  expect(overflow).toBe(0);
});
