import { expect, test, type Page } from '@playwright/test';
import { listedRecipe } from './listedRecipe.ts';

// The tests share one database, so the tags in use are made up in each test

const TAGS = [
  { name: 'tb-baking', count: 4 },
  { name: 'tb-beef', count: 4 },
  { name: 'tb-breakfast', count: 3 },
  { name: 'tb-curry', count: 2 },
  { name: 'tb-fish', count: 1 },
  { name: 'tb-quick', count: 7 },
  { name: 'tb-soup', count: 5 },
  { name: 'tb-sunday', count: 2 },
  { name: 'tb-vegan', count: 11 },
];

async function openList(page: Page, tags: object[] = TAGS): Promise<void> {
  await page.route('**/api/tags', (route) => route.fulfill({ json: tags }));
  await page.goto('/');
  await expect(tagButtons(page)).toHaveCount(Math.min(tags.length, 7) + 2);
}

function tagButtons(page: Page) {
  return page.getByRole('group', { name: 'Filter by tag' }).getByRole('button');
}

function button(page: Page, name: string) {
  return page
    .getByRole('group', { name: 'Filter by tag' })
    .getByRole('button', { name, exact: true });
}

async function expectChosen(page: Page, names: string[]): Promise<void> {
  const chosen = page
    .getByRole('group', { name: 'Filter by tag' })
    .getByRole('button', { pressed: true });
  await expect(chosen).toHaveText(names);
}

test('shows the seven most-used tags with their counts', async ({ page }) => {
  await openList(page);

  await expect(tagButtons(page)).toHaveText([
    'All',
    'tb-vegan 11',
    'tb-quick 7',
    'tb-soup 5',
    'tb-baking 4',
    'tb-beef 4',
    'tb-breakfast 3',
    'tb-curry 2',
    'All tags',
  ]);
  await expectChosen(page, ['All']);
});

test('adds and removes tags, and clears them with All', async ({ page }) => {
  const title = 'Buttoned broth';
  const res = await page.request.post('/api/recipes', {
    data: {
      title,
      ingredients: [
        { originalText: 'salt', quantity: null, unit: null, name: 'salt' },
      ],
      steps: ['Boil'],
      tags: ['tb-soup', 'tb-quick'],
    },
  });
  expect(res.status()).toBe(201);
  await openList(page);
  const search = page.getByRole('searchbox', { name: 'Search recipes' });
  const row = listedRecipe(page, title);
  await search.fill('buttoned');

  await button(page, 'tb-soup 5').click();
  await button(page, 'tb-quick 7').click();
  await expectChosen(page, ['tb-quick 7', 'tb-soup 5']);
  await expect(row).toBeVisible();

  await button(page, 'tb-vegan 11').click();
  await expect(page.getByText('at least two of these tags')).toBeVisible();
  await expect(row).toBeVisible();

  // With two tags, a recipe needs both
  await button(page, 'tb-soup 5').click();
  await expectChosen(page, ['tb-vegan 11', 'tb-quick 7']);
  await expect(page.getByText('No recipes match')).toBeVisible();

  await button(page, 'All').click();
  await expectChosen(page, ['All']);
  await expect(search).toHaveValue('buttoned');
  await expect(row).toBeVisible();
});

test('gives a less common tag a button while chosen', async ({ page }) => {
  await openList(page);
  const allTags = button(page, 'All tags');
  await allTags.click();
  await expect(allTags).toHaveAttribute('aria-expanded', 'true');
  const picker = page.getByRole('combobox', { name: 'Find a tag' });
  await expect(picker).toBeFocused();
  await picker.fill('tb-fish');
  await page.getByRole('option', { name: 'tb-fish' }).click();
  await expectChosen(page, ['tb-fish 1']);

  // The keyboard focus isn't lost when the button goes
  await button(page, 'tb-fish 1').click();
  await expect(button(page, 'tb-fish 1')).toBeHidden();
  await expect(allTags).toBeFocused();

  await allTags.click();
  await expect(picker).toBeHidden();
});

test('scrolls only the row of tags on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  const long = { name: 'uninterrupted'.repeat(8), count: 20 };
  await openList(page, [...TAGS, long]);

  const row = page.getByRole('group', { name: 'Filter by tag' });
  const hidden = await row.evaluate(
    (element) => element.scrollWidth - element.clientWidth,
  );
  expect(hidden).toBeGreaterThan(0);
  // It reaches both edges, but starts level with the search box
  expect(await row.boundingBox()).toMatchObject({ x: 0, width: 360 });
  expect((await button(page, 'All').boundingBox())?.x).toBe(16);
  const overflow = await page
    .locator('html')
    .evaluate((html) => html.scrollWidth - html.clientWidth);
  expect(overflow).toBe(0);

  // Shortened, but still read out in full, and with its count showing
  const box = await button(page, `${long.name} 20`).boundingBox();
  expect(box?.width).toBeLessThan(328);
  await button(page, 'All tags').click();
  await expect(
    page.getByRole('combobox', { name: 'Find a tag' }),
  ).toBeVisible();
});
