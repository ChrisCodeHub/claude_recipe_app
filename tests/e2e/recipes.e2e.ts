import { expect, test, type Page } from '@playwright/test';

// The tests share one database, so each uses its own recipe titles
const RECIPES_URL = '**/api/recipes';

/** An ingredient as it is saved without being parsed. */
function unparsed(line: string) {
  return { originalText: line, quantity: null, unit: null, name: line.trim() };
}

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
      ingredients: ['  ½ tsp salt', '2 leeks'].map(unparsed),
      steps: ['Chop', 'Boil'],
      tags: ['vegan'],
    },
  });
  expect(res.status()).toBe(201);
  const { id } = (await res.json()) as { id: number };
  return `/api/recipes/${id}`;
}

async function openReview(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Review ingredients' }).click();
  await expect(
    page.getByRole('heading', { name: 'Review ingredients' }),
  ).toBeVisible();
}

/** Saves the form without correcting any ingredients. */
async function reviewAndSave(page: Page): Promise<void> {
  await openReview(page);
  await page.getByRole('button', { name: 'Save recipe' }).click();
}

function tagPicker(page: Page) {
  return page.getByRole('combobox', { name: 'Tags' });
}

/** Expects these tags on the open recipe, in this order. */
async function expectTags(page: Page, tags: string[]): Promise<void> {
  await expect(
    page.getByRole('list', { name: 'Tags' }).getByRole('listitem'),
  ).toHaveText(tags);
}

/** Finds the review fields for an ingredient line. */
function reviewFields(page: Page, line: string) {
  const group = page.getByRole('group', { name: line, exact: true });
  return {
    quantity: group.getByLabel('Quantity'),
    unit: group.getByLabel('Unit'),
    name: group.getByLabel('Name'),
  };
}

async function expectReview(
  page: Page,
  line: string,
  [quantity, unit, name]: [string, string, string],
): Promise<void> {
  const fields = reviewFields(page, line);
  await expect(fields.quantity).toHaveValue(quantity);
  await expect(fields.unit).toHaveValue(unit);
  await expect(fields.name).toHaveValue(name);
}

async function savedIngredients(page: Page, address: string): Promise<unknown> {
  const recipe = (await (await page.request.get(address)).json()) as {
    ingredients: unknown;
  };
  return recipe.ingredients;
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

/** Chooses something from the open recipe's "More" menu. */
async function chooseMore(page: Page, name: string): Promise<void> {
  await page.getByRole('button', { name: 'More', exact: true }).click();
  await page.getByRole('menuitem', { name }).click();
}

/** Opens a recipe from the list, then its delete pop-up. */
async function openDeleteDialog(page: Page, title: string) {
  await page.goto('/');
  await page.getByRole('button', { name: title }).click();
  await chooseMore(page, 'Delete recipe');

  const dialog = page.getByRole('dialog', { name: 'Delete recipe?' });
  return {
    dialog,
    confirmation: dialog.getByLabel('Type “permanently delete” to confirm'),
    deleteButton: dialog.getByRole('button', { name: 'Delete' }),
  };
}

/** Expects these details, such as ['Serves', '4'], on the open recipe. */
async function expectFacts(
  page: Page,
  facts: [label: string, value: string][],
): Promise<void> {
  await expect(page.getByRole('term')).toHaveText(facts.map(([name]) => name));
  await expect(page.getByRole('definition')).toHaveText(
    facts.map(([, value]) => value),
  );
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
  await reviewAndSave(page);
  expect((await request).postDataJSON()).toEqual({
    title: 'Omelette',
    servings: 2,
    prepMinutes: 5,
    cookMinutes: 10,
    ingredients: [
      { originalText: '2 eggs', quantity: 2, unit: null, name: 'eggs' },
      unparsed('  salt to taste'),
    ],
    steps: ['Beat', 'Fry'],
    tags: [],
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
  await page.getByRole('button', { name: 'Review ingredients' }).click();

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
  await openReview(page);
  await reviewFields(page, '2 eggs').name.fill('large eggs');
  await page.getByRole('button', { name: 'Save recipe' }).click();

  await expect(page.getByRole('alert')).toContainText('couldn’t be saved');
  await expectReview(page, '2 eggs', ['2', '', 'large eggs']);
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page.getByLabel('Title')).toHaveValue('Pancakes');
  await expect(page.getByLabel('Steps')).toHaveValue('Beat\nFry\n');

  // The old error has gone, and the correction hasn't
  await openReview(page);
  await expect(page.getByRole('alert')).toBeHidden();
  await expectReview(page, '2 eggs', ['2', '', 'large eggs']);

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
      json: [
        {
          id: 1,
          title,
          servings: 4,
          prepMinutes: 100,
          cookMinutes: 100,
          photoFilename: null,
          tags: ['Extraordinary'.repeat(10)],
        },
      ],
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
  await expectFacts(page, [
    ['Cook', '20 min'],
    ['Serves', '4'],
  ]);
  await expect(
    page.getByRole('list', { name: 'Ingredients' }).getByRole('listitem'),
  ).toHaveText(['½ tsp salt', '2 leeks']);
  await expect(
    page.getByRole('list', { name: 'Steps' }).getByRole('listitem'),
  ).toHaveText(['Chop', 'Boil']);
  await expectTags(page, ['vegan']);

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
    photoFilename: null,
    tags: [long],
  };
  await page.route(RECIPES_URL, (route) => route.fulfill({ json: [summary] }));
  await page.route('**/api/recipes/1', (route) =>
    route.fulfill({
      json: {
        ...summary,
        ingredients: [unparsed(long)],
        steps: [long],
      },
    }),
  );
  await page.goto('/');
  await page.getByRole('button', { name: long }).click();

  await expect(page.getByRole('heading', { name: long })).toBeVisible();
  await expectNoSidewaysScroll(page);

  await chooseMore(page, 'Delete recipe');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText(long);
  const overflow = await dialog.evaluate(
    (element) => element.scrollWidth - element.clientWidth,
  );
  expect(overflow).toBe(0);
});

test('adds tags, including one typed without Enter', async ({ page }) => {
  await openForm(page);
  await fillRequired(page, 'Tagged frittata');
  await tagPicker(page).fill(' Brunch ');
  await tagPicker(page).press('Enter');
  // A repeat, which is dropped
  await tagPicker(page).fill('BRUNCH');
  await tagPicker(page).press('Enter');
  await tagPicker(page).fill('Eggy');
  await openReview(page);

  // Going back shows both as tags, with nothing left in the box
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page.getByText('brunch', { exact: true })).toHaveCount(1);
  await expect(page.getByText('eggy', { exact: true })).toBeVisible();
  await expect(tagPicker(page)).toHaveValue('');

  await reviewAndSave(page);
  await page.getByRole('button', { name: 'Tagged frittata' }).click();
  await expectTags(page, ['brunch', 'eggy']);
});

test('suggests existing tags and removes old ones', async ({ page }) => {
  await addRecipe(page, 'Suggested salad');
  const loaded = page.waitForResponse('**/api/tags');
  await openEditForm(page, 'Suggested salad');
  await (await loaded).finished();

  // Not suggested while the recipe has it
  await tagPicker(page).fill('VEGA');
  const suggestion = page.getByRole('option', { name: 'vegan', exact: true });
  await expect(suggestion).toBeHidden();

  await tagPicker(page).fill('');
  await tagPicker(page).press('Backspace');
  // Removed, so it is suggested again
  await expect(suggestion).toBeVisible();
  await tagPicker(page).fill('lunch');
  await tagPicker(page).press('Enter');
  await tagPicker(page).fill('VEGA');
  await suggestion.click();
  await reviewAndSave(page);
  await expectTags(page, ['lunch', 'vegan']);

  await page.getByRole('button', { name: 'Edit recipe' }).click();
  await tagPicker(page).press('Backspace');
  await tagPicker(page).press('Backspace');
  await reviewAndSave(page);
  await expect(
    page.getByRole('heading', { name: 'Suggested salad' }),
  ).toBeVisible();
  await expect(page.getByRole('list', { name: 'Tags' })).toBeHidden();
});

test('accepts tags when suggestions fail to load', async ({ page }) => {
  await page.route('**/api/tags', (route) => route.abort());
  await openForm(page);
  await fillRequired(page, 'Unsuggested stew');
  await tagPicker(page).fill('hearty');
  await reviewAndSave(page);

  await page.getByRole('button', { name: 'Unsuggested stew' }).click();
  await expectTags(page, ['hearty']);
});

test('fits a long tag in the form on a phone screen', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await openForm(page);
  const long = 'unbreakable'.repeat(10);
  await tagPicker(page).fill(long);
  await tagPicker(page).press('Enter');

  await expect(page.getByText(long)).toBeVisible();
  await expectNoSidewaysScroll(page);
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
  await reviewAndSave(page);

  // Back on the recipe, showing what was saved
  await expect(
    page.getByRole('heading', { name: 'Leek risotto' }),
  ).toBeVisible();
  await expectFacts(page, [
    ['Prep', '5 min'],
    ['Cook', '20 min'],
  ]);

  // The untouched lines keep their exact spacing, and are now parsed
  expect(await (await page.request.get(address)).json()).toMatchObject({
    title: 'Leek risotto',
    servings: null,
    prepMinutes: 5,
    cookMinutes: 20,
    ingredients: [
      {
        originalText: '  ½ tsp salt',
        quantity: 0.5,
        unit: 'tsp',
        name: 'salt',
      },
      { originalText: '2 leeks', quantity: 2, unit: null, name: 'leeks' },
    ],
    steps: ['Chop', 'Boil', 'Serve'],
    tags: ['vegan'],
  });

  await page.reload();
  await expect(
    page.getByRole('button', { name: 'Leek risotto' }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Plain risotto' }),
  ).toBeHidden();
});

test('keeps corrections when a recipe is edited again', async ({ page }) => {
  // Saved unparsed, like the recipes from before the parser existed
  const address = await addRecipe(page, 'Old broth');
  await openEditForm(page, 'Old broth');
  await openReview(page);
  await expectReview(page, '½ tsp salt', ['0.5', 'tsp', 'salt']);
  await expectReview(page, '2 leeks', ['2', '', 'leeks']);

  const salt = reviewFields(page, '½ tsp salt');
  await salt.quantity.fill('1 1/2');
  await salt.unit.selectOption('tbsp');
  await salt.name.fill('sea salt');
  await page.getByRole('button', { name: 'Save recipe' }).click();

  // The recipe still shows the line as typed
  await expect(
    page.getByRole('list', { name: 'Ingredients' }).getByRole('listitem'),
  ).toHaveText(['½ tsp salt', '2 leeks']);
  const corrected = [
    {
      originalText: '  ½ tsp salt',
      quantity: 1.5,
      unit: 'tbsp',
      name: 'sea salt',
    },
    { originalText: '2 leeks', quantity: 2, unit: null, name: 'leeks' },
  ];
  expect(await savedIngredients(page, address)).toEqual(corrected);

  await page.getByRole('button', { name: 'Edit recipe' }).click();
  await page.getByLabel('Title').fill('New broth');
  await openReview(page);
  await expectReview(page, '½ tsp salt', ['1.5', 'tbsp', 'sea salt']);
  await page.getByRole('button', { name: 'Save recipe' }).click();
  await expect(page.getByRole('heading', { name: 'New broth' })).toBeVisible();
  expect(await savedIngredients(page, address)).toEqual(corrected);
});

test('keeps text and corrections when going back', async ({ page }) => {
  await openForm(page);
  await fillRequired(page, 'Fried eggs');
  await openReview(page);
  await reviewFields(page, '2 eggs').name.fill('duck eggs');
  await page.getByRole('button', { name: 'Back' }).click();

  await expect(page.getByLabel('Title')).toHaveValue('Fried eggs');
  await expect(page.getByLabel('Ingredients')).toHaveValue(
    '2 eggs\n\n  salt to taste',
  );
  await expect(page.getByLabel('Steps')).toHaveValue('Beat\nFry\n');

  await page.getByLabel('Ingredients').fill('10g butter\n2 eggs');
  await openReview(page);
  await expect(page.getByRole('group')).toHaveCount(2);
  await expectReview(page, '10g butter', ['10', 'g', 'butter']);
  await expectReview(page, '2 eggs', ['2', '', 'duck eggs']);
});

test('explains corrections that are invalid', async ({ page }) => {
  await openForm(page);
  await fillRequired(page, 'Scrambled eggs');
  await openReview(page);
  const eggs = reviewFields(page, '2 eggs');
  const salt = reviewFields(page, 'salt to taste');
  await expect(eggs.quantity).toBeFocused();
  await eggs.name.fill(' ');
  await salt.quantity.fill('a pinch');
  await page.getByRole('button', { name: 'Save recipe' }).click();

  await expect(eggs.name).toBeFocused();
  await expect(eggs.name).toHaveAccessibleDescription('Enter a name');
  await expect(salt.quantity).toHaveAccessibleDescription(
    'Enter a number above 0',
  );

  await eggs.name.fill('eggs');
  await salt.quantity.fill('');
  await salt.unit.selectOption('g');
  await page.getByRole('button', { name: 'Save recipe' }).click();
  await expect(salt.quantity).toBeFocused();
  await expect(salt.quantity).toHaveAccessibleDescription(
    'Enter a quantity, or remove the unit',
  );

  await salt.unit.selectOption('None');
  await page.getByRole('button', { name: 'Save recipe' }).click();
  await expect(
    page.getByRole('button', { name: 'Scrambled eggs' }),
  ).toBeVisible();
});

test('corrects a unit typo only when asked to', async ({ page }) => {
  await openForm(page);
  await page.getByLabel('Title').fill('Syrup');
  await page
    .getByLabel('Ingredients')
    .fill('2 tbps of sugar\n3 tps honey\n2 cloves');
  await page.getByLabel('Steps').fill('Heat');
  await openReview(page);

  const suggestions = page.getByRole('button', { name: 'Did you mean' });
  await expect(suggestions).toHaveText([
    'Did you mean tbsp?',
    'Did you mean tsp?',
  ]);
  await expectReview(page, '2 tbps of sugar', ['2', '', 'tbps of sugar']);

  await suggestions.first().click();
  await expectReview(page, '2 tbps of sugar', ['2', 'tbsp', 'sugar']);
  await expect(reviewFields(page, '2 tbps of sugar').unit).toBeFocused();
  await expect(suggestions).toHaveText(['Did you mean tsp?']);

  const request = page.waitForRequest(
    (req) => req.url().endsWith('/api/recipes') && req.method() === 'POST',
  );
  await page.getByRole('button', { name: 'Save recipe' }).click();
  expect((await request).postDataJSON()).toMatchObject({
    ingredients: [
      {
        originalText: '2 tbps of sugar',
        quantity: 2,
        unit: 'tbsp',
        name: 'sugar',
      },
      // The ignored suggestion changes nothing
      {
        originalText: '3 tps honey',
        quantity: 3,
        unit: null,
        name: 'tps honey',
      },
      { originalText: '2 cloves', quantity: 2, unit: null, name: 'cloves' },
    ],
  });
  await expect(page.getByRole('button', { name: 'Syrup' })).toBeVisible();
});

test('fits the ingredient review on a phone screen', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  const long = 'Unbreakable'.repeat(10);
  await openForm(page);
  await page.getByLabel('Title').fill('Narrow');
  await page.getByLabel('Ingredients').fill(`${long}\n2 tbps ${long}`);
  await page.getByLabel('Steps').fill('Mix');
  await openReview(page);

  await expect(
    page.getByRole('button', { name: 'Did you mean tbsp?' }),
  ).toBeVisible();
  await expectNoSidewaysScroll(page);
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
  await page.getByRole('button', { name: 'Review ingredients' }).click();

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
  await reviewAndSave(page);

  await expect(page.getByRole('alert')).toContainText('couldn’t be saved');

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
  await reviewAndSave(page);

  await expect(page.getByRole('alert')).toContainText('no longer exists');
  await page.getByRole('button', { name: 'Back' }).click();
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
  await chooseMore(page, 'Delete recipe');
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
