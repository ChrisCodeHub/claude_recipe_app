import { expect, test, type Locator, type Page } from '@playwright/test';
import { listedRecipe } from './listedRecipe.ts';

// The tests share one database, so each uses its own recipe title

const DESKTOP = { width: 1280, height: 800 };
const PHONE = { width: 360, height: 640 };

type Details = {
  servings?: number;
  prepMinutes?: number;
  cookMinutes?: number;
  photo?: boolean;
};

/** Adds a recipe through the API, then opens it from the list. */
async function openRecipe(
  page: Page,
  title: string,
  { photo = false, ...details }: Details = {},
): Promise<void> {
  const res = await page.request.post('/api/recipes', {
    data: {
      title,
      ...details,
      ingredients: [
        { originalText: 'salt', quantity: null, unit: null, name: 'salt' },
      ],
      steps: ['Mix', 'Cook'],
      tags: [],
    },
  });
  expect(res.status()).toBe(201);
  const { id } = (await res.json()) as { id: number };

  await page.goto('/');
  if (photo) {
    // Any JPEG will do
    const saved = await page.request.put(`/api/recipes/${id}/photo`, {
      headers: { 'Content-Type': 'image/jpeg' },
      data: await page.screenshot({ type: 'jpeg' }),
    });
    expect(saved.ok()).toBe(true);
  }
  await listedRecipe(page, title).click();
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
}

async function box(locator: Locator) {
  const found = await locator.boundingBox();
  if (!found) throw new Error('Not on the page');
  const { x, y, width, height } = found;
  return { left: x, top: y, right: x + width, bottom: y + height };
}

function parts(page: Page, title: string) {
  return {
    title: page.getByRole('heading', { name: title }),
    photo: page.getByRole('img', { name: `Photo of ${title}` }),
    ingredients: page.getByRole('list', { name: 'Ingredients' }),
    steps: page.getByRole('list', { name: 'Steps' }),
  };
}

test('uses two columns on a desktop', async ({ page }) => {
  await page.setViewportSize(DESKTOP);
  await openRecipe(page, 'Columned curry', { photo: true });
  const found = parts(page, 'Columned curry');
  const title = await box(found.title);
  const photo = await box(found.photo);
  const ingredients = await box(found.ingredients);
  const steps = await box(found.steps);

  expect(photo.left).toBeGreaterThan(title.right);
  expect(ingredients.top).toBeGreaterThan(photo.bottom);
  expect(steps.left).toBeGreaterThan(ingredients.right);
  expect(steps.right - steps.left).toBeGreaterThan(
    ingredients.right - ingredients.left,
  );
  // Cropped, whatever the photo's shape
  const shape = (photo.right - photo.left) / (photo.bottom - photo.top);
  expect(shape).toBeCloseTo(4 / 3, 1);
});

test('puts the photo first in one column on a phone', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await openRecipe(page, 'Stacked stew', { photo: true });
  const found = parts(page, 'Stacked stew');
  const title = await box(found.title);
  const ingredients = await box(found.ingredients);

  expect(title.top).toBeGreaterThan((await box(found.photo)).bottom);
  expect(ingredients.top).toBeGreaterThan(title.bottom);
  expect((await box(found.steps)).top).toBeGreaterThan(ingredients.bottom);
});

test('gives a long title the full width without a photo', async ({ page }) => {
  await page.setViewportSize(DESKTOP);
  const title = 'Unpictured pudding with a title that needs a lot of room';
  await openRecipe(page, title);
  const found = parts(page, title);

  await expect(found.photo).toBeHidden();
  const { left, right } = await box(found.title);
  expect(right - left).toBeGreaterThan(DESKTOP.width / 2);
});

test('shows long times in hours, and a time of 0', async ({ page }) => {
  await openRecipe(page, 'Overnight oats', {
    prepMinutes: 0,
    cookMinutes: 1110,
  });

  // Servings weren't entered, so they are left out
  await expect(page.getByRole('term')).toHaveText(['Prep', 'Cook']);
  await expect(page.getByRole('definition')).toHaveText([
    '0 min',
    '18 h 30 min',
  ]);
});

test('shows no details when none were entered', async ({ page }) => {
  await openRecipe(page, 'Bare bread');

  await expect(page.getByRole('term')).toHaveCount(0);
});

test('offers only what suits the recipe in the More menu', async ({ page }) => {
  await openRecipe(page, 'Menu without photo');
  const more = page.getByRole('button', { name: 'More', exact: true });
  const items = page.getByRole('menu', { name: 'More' }).getByRole('menuitem');
  await more.click();
  await expect(items).toHaveText(['Add photo', 'Delete recipe']);
  const { top, bottom } = await box(items.first());
  expect(bottom - top).toBeGreaterThanOrEqual(44);

  await openRecipe(page, 'Menu with picture', { photo: true });
  await more.click();
  await expect(items).toHaveText([
    'Replace photo',
    'Remove photo',
    'Delete recipe',
  ]);
});

test('returns the focus to More when cancelled', async ({ page }) => {
  await openRecipe(page, 'Focused focaccia', { photo: true });
  const more = page.getByRole('button', { name: 'More', exact: true });
  await more.press('Enter');
  await expect(
    page.getByRole('menuitem', { name: 'Replace photo' }),
  ).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(more).toBeFocused();

  const popUps = [
    { item: 'Remove photo', first: { role: 'button', name: 'Cancel' } },
    { item: 'Delete recipe', first: { role: 'textbox', name: /Type/ } },
  ] as const;
  for (const { item, first } of popUps) {
    await more.press('Enter');
    await page.getByRole('menuitem', { name: item }).press('Enter');
    const dialog = page.getByRole('dialog');
    await expect(
      dialog.getByRole(first.role, { name: first.name }),
    ).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(more).toBeFocused();
  }
});
