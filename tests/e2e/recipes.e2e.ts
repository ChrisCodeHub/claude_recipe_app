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

/** Adds a recipe through the API, and returns its address there. */
async function addRecipe(page: Page, title: string): Promise<string> {
  const res = await page.request.post('/api/recipes', {
    data: {
      title,
      servings: 4,
      cookMinutes: 20,
      ingredients: ['  ½ tsp salt', '2 leeks'],
      steps: ['Chop', 'Boil'],
    },
  });
  expect(res.status()).toBe(201);
  const { id } = (await res.json()) as { id: number };
  return `/api/recipes/${id}`;
}

/** Opens a recipe from the list, then its edit form. */
async function openEditForm(page: Page, title: string): Promise<void> {
  await page.goto('/');
  await page.getByRole('button', { name: title }).click();
  await page.getByRole('button', { name: 'Edit recipe' }).click();
  await expect(
    page.getByRole('heading', { name: 'Edit recipe' }),
  ).toBeVisible();
}

/** Opens a recipe from the list, then its delete pop-up. */
async function openDeleteDialog(page: Page, title: string) {
  await page.goto('/');
  await page.getByRole('button', { name: title }).click();
  await page.getByRole('button', { name: 'Delete recipe' }).click();

  const dialog = page.getByRole('dialog', { name: 'Delete recipe?' });
  return {
    dialog,
    confirmation: dialog.getByLabel('Type “permanently delete” to confirm'),
    deleteButton: dialog.getByRole('button', { name: 'Delete' }),
  };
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

test('opens a recipe from the list and goes back', async ({ page }) => {
  await addRecipe(page, 'Leek soup');
  await page.goto('/');
  await page.getByRole('button', { name: 'Leek soup' }).click();

  await expect(page.getByRole('heading', { name: 'Leek soup' })).toBeVisible();
  await expect(page.getByText('Serves 4 · Cook 20 min')).toBeVisible();
  await expect(
    page.getByRole('list', { name: 'Ingredients' }).getByRole('listitem'),
  ).toHaveText(['½ tsp salt', '2 leeks']);
  await expect(
    page.getByRole('list', { name: 'Steps' }).getByRole('listitem'),
  ).toHaveText(['Chop', 'Boil']);

  const back = page.getByRole('button', { name: 'Back to recipes' });
  await expect(back).toBeFocused();
  await back.click();
  await expect(page.getByRole('button', { name: 'Leek soup' })).toBeVisible();
});

test('says when an opened recipe has been deleted', async ({ page }) => {
  await addRecipe(page, 'Long-lived');
  const address = await addRecipe(page, 'Short-lived');
  await page.goto('/');
  const row = page.getByRole('button', { name: 'Short-lived' });
  await expect(row).toBeVisible();

  // Someone else deletes it while the list is open
  expect((await page.request.delete(address)).status()).toBe(204);
  await row.click();
  await expect(page.getByRole('alert')).toContainText('no longer exists');

  await page.getByRole('button', { name: 'Back to recipes' }).click();
  await expect(page.getByRole('button', { name: 'Long-lived' })).toBeVisible();
  await expect(row).toBeHidden();
});

test('can try again when a recipe fails to load', async ({ page }) => {
  const address = await addRecipe(page, 'Hard to load');
  await page.route(`**${address}`, (route) => route.abort());
  await page.goto('/');
  await page.getByRole('button', { name: 'Hard to load' }).click();
  await expect(page.getByRole('alert')).toContainText('couldn’t be loaded');

  await page.unroute(`**${address}`);
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(
    page.getByRole('heading', { name: 'Hard to load' }),
  ).toBeVisible();
});

test('fits a long recipe on a phone screen', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  const long = 'Unbreakable'.repeat(10);
  const summary = {
    id: 1,
    title: long,
    servings: 4,
    prepMinutes: 100,
    cookMinutes: 100,
  };
  await page.route(RECIPES_URL, (route) => route.fulfill({ json: [summary] }));
  await page.route('**/api/recipes/1', (route) =>
    route.fulfill({ json: { ...summary, ingredients: [long], steps: [long] } }),
  );
  await page.goto('/');
  await page.getByRole('button', { name: long }).click();

  await expect(page.getByRole('heading', { name: long })).toBeVisible();
  await expectNoSidewaysScroll(page);

  await page.getByRole('button', { name: 'Delete recipe' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText(long);
  const overflow = await dialog.evaluate(
    (element) => element.scrollWidth - element.clientWidth,
  );
  expect(overflow).toBe(0);
});

test('edits a recipe', async ({ page }) => {
  const address = await addRecipe(page, 'Plain risotto');
  await openEditForm(page, 'Plain risotto');

  await expect(page.getByLabel('Title')).toHaveValue('Plain risotto');
  await expect(page.getByLabel('Servings')).toHaveValue('4');
  await expect(page.getByLabel('Preparation')).toHaveValue('');
  await expect(page.getByLabel('Cooking')).toHaveValue('20');
  await expect(page.getByLabel('Ingredients')).toHaveValue(
    '  ½ tsp salt\n2 leeks',
  );
  await expect(page.getByLabel('Steps')).toHaveValue('Chop\nBoil');

  await page.getByLabel('Title').fill('Leek risotto');
  await page.getByLabel('Servings').fill('');
  await page.getByLabel('Preparation').fill('5');
  await page.getByLabel('Steps').fill('Chop\nBoil\nServe');
  await page.getByRole('button', { name: 'Save recipe' }).click();

  // Back on the recipe, showing what was saved
  await expect(
    page.getByRole('heading', { name: 'Leek risotto' }),
  ).toBeVisible();
  await expect(page.getByText('Prep 5 min · Cook 20 min')).toBeVisible();

  // The untouched ingredients keep their exact spacing
  expect(await (await page.request.get(address)).json()).toMatchObject({
    title: 'Leek risotto',
    servings: null,
    prepMinutes: 5,
    cookMinutes: 20,
    ingredients: ['  ½ tsp salt', '2 leeks'],
    steps: ['Chop', 'Boil', 'Serve'],
  });

  await page.reload();
  await expect(
    page.getByRole('button', { name: 'Leek risotto' }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Plain risotto' }),
  ).toBeHidden();
});

test('changes nothing when an edit is cancelled', async ({ page }) => {
  await addRecipe(page, 'Unchanged stew');
  await openEditForm(page, 'Unchanged stew');
  await page.getByLabel('Title').fill('Changed by mistake');
  await page.getByRole('button', { name: 'Cancel' }).click();

  await expect(
    page.getByRole('heading', { name: 'Unchanged stew' }),
  ).toBeVisible();
});

test('does not save an edit that is invalid', async ({ page }) => {
  await addRecipe(page, 'Needs a title');
  await openEditForm(page, 'Needs a title');
  await page.getByLabel('Title').fill(' ');
  await page.getByRole('button', { name: 'Save recipe' }).click();

  await expect(page.getByLabel('Title')).toHaveAccessibleDescription(
    'Enter a title',
  );
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(
    page.getByRole('heading', { name: 'Needs a title' }),
  ).toBeVisible();
});

test('keeps the edited text when saving fails', async ({ page }) => {
  const address = await addRecipe(page, 'Flaky pie');
  await openEditForm(page, 'Flaky pie');
  await page.getByLabel('Title').fill('Flakier pie');
  await page.route(`**${address}`, (route) => route.abort());
  await page.getByRole('button', { name: 'Save recipe' }).click();

  await expect(page.getByRole('alert')).toContainText('couldn’t be saved');
  await expect(page.getByLabel('Title')).toHaveValue('Flakier pie');

  await page.unroute(`**${address}`);
  await page.getByRole('button', { name: 'Save recipe' }).click();
  await expect(
    page.getByRole('heading', { name: 'Flakier pie' }),
  ).toBeVisible();
});

test('says when a recipe is deleted during an edit', async ({ page }) => {
  const address = await addRecipe(page, 'Vanishing cake');
  await openEditForm(page, 'Vanishing cake');
  await page.getByLabel('Title').fill('Rescued cake');

  // Someone else deletes it while the form is open
  expect((await page.request.delete(address)).status()).toBe(204);
  await page.getByRole('button', { name: 'Save recipe' }).click();

  await expect(page.getByRole('alert')).toContainText('no longer exists');
  await expect(page.getByLabel('Title')).toHaveValue('Rescued cake');
});

test('deletes a recipe once the words are typed', async ({ page }) => {
  await addRecipe(page, 'Keep me');
  const address = await addRecipe(page, 'Burnt toast');
  const { dialog, confirmation, deleteButton } = await openDeleteDialog(
    page,
    'Burnt toast',
  );
  await expect(dialog).toContainText('Burnt toast');
  await expect(confirmation).toBeFocused();
  await expect(deleteButton).toBeDisabled();

  await confirmation.fill('permanently delete');
  await deleteButton.click();

  // Back on the list, without the deleted recipe
  await expect(page.getByRole('button', { name: 'Keep me' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Burnt toast' })).toBeHidden();
  expect((await page.request.get(address)).status()).toBe(404);
});

test('deletes nothing for the wrong words or Cancel', async ({ page }) => {
  const address = await addRecipe(page, 'Precious pudding');
  let deletes = 0;
  page.on('request', (request) => {
    if (request.method() === 'DELETE') deletes += 1;
  });
  const { dialog, confirmation, deleteButton } = await openDeleteDialog(
    page,
    'Precious pudding',
  );

  for (const words of ['delete', 'Permanently delete', 'permanently delete ']) {
    await confirmation.fill(words);
    await expect(deleteButton).toBeDisabled();
    await confirmation.press('Enter');
  }

  // Even the right words do nothing when cancelled, and must be typed again
  await confirmation.fill('permanently delete');
  await expect(deleteButton).toBeEnabled();
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toBeHidden();
  await page.getByRole('button', { name: 'Delete recipe' }).click();
  await expect(confirmation).toHaveValue('');

  await confirmation.press('Escape');
  await expect(dialog).toBeHidden();
  expect(deletes).toBe(0);
  expect((await page.request.get(address)).status()).toBe(200);
});

test('can try again when deleting fails', async ({ page }) => {
  const address = await addRecipe(page, 'Stubborn stain');
  const { dialog, confirmation, deleteButton } = await openDeleteDialog(
    page,
    'Stubborn stain',
  );
  await page.route(`**${address}`, (route) => route.abort());
  await confirmation.fill('permanently delete');
  await deleteButton.click();
  await expect(dialog.getByRole('alert')).toContainText('couldn’t be deleted');

  await page.unroute(`**${address}`);
  await deleteButton.click();
  await expect(page.getByRole('button', { name: 'Add recipe' })).toBeVisible();
  expect((await page.request.get(address)).status()).toBe(404);
});

test('returns to the list if someone else deleted it first', async ({
  page,
}) => {
  const address = await addRecipe(page, 'Already gone');
  const { confirmation } = await openDeleteDialog(page, 'Already gone');
  expect((await page.request.delete(address)).status()).toBe(204);

  await confirmation.fill('permanently delete');
  await confirmation.press('Enter');
  await expect(page.getByRole('button', { name: 'Add recipe' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Already gone' })).toBeHidden();
});
