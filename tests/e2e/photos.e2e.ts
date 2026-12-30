import { expect, test, type Page } from '@playwright/test';

// The tests share one database, so each uses its own recipe title

type Upload = { name: string; mimeType: string; buffer: Buffer };

/** Adds a recipe through the API, opens it, and returns its API address. */
async function openNewRecipe(page: Page, title: string): Promise<string> {
  const res = await page.request.post('/api/recipes', {
    data: {
      title,
      ingredients: [
        { originalText: 'salt', quantity: null, unit: null, name: 'salt' },
      ],
      steps: ['Cook'],
      tags: [],
    },
  });
  expect(res.status()).toBe(201);
  const { id } = (await res.json()) as { id: number };

  await page.goto('/');
  await page.getByRole('button', { name: title }).click();
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
  return `/api/recipes/${id}`;
}

/** Draws a JPEG of this size. */
async function drawPhoto(
  page: Page,
  width: number,
  height: number,
): Promise<Upload> {
  const url = await page.evaluate(
    ([width, height]) => {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('No canvas');
      context.fillStyle = 'teal';
      context.fillRect(0, 0, width, height);
      return canvas.toDataURL('image/jpeg');
    },
    [width, height] as const,
  );
  return {
    name: 'photo.jpg',
    mimeType: 'image/jpeg',
    buffer: Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'),
  };
}

/** Marks a JPEG as needing a quarter turn, as phones do. */
function rotated(photo: Upload): Upload {
  const exif = Buffer.concat([
    Buffer.from('Exif\0\0MM\0*\0\0\0\x08', 'latin1'),
    // One entry: orientation (0x0112), a short, one value, which is 6
    Buffer.from('0001011200030000000100060000' + '00000000', 'hex'),
  ]);
  const header = Buffer.from([0xff, 0xe1, 0, exif.length + 2]);
  const { buffer } = photo;
  return {
    ...photo,
    buffer: Buffer.concat([
      buffer.subarray(0, 2),
      header,
      exif,
      buffer.subarray(2),
    ]),
  };
}

/** Chooses something from the open recipe's "More" menu. */
async function chooseMore(page: Page, name: string): Promise<void> {
  await page.getByRole('button', { name: 'More', exact: true }).click();
  await page.getByRole('menuitem', { name }).click();
}

async function choose(page: Page, item: string, file: Upload) {
  const chooser = page.waitForEvent('filechooser');
  await chooseMore(page, item);
  await (await chooser).setFiles(file);
}

function photo(page: Page) {
  return page.getByRole('img', { name: 'Photo of' });
}

/** Waits for a photo of this size to be shown, and returns its address. */
async function expectPhoto(
  page: Page,
  width: number,
  height: number,
): Promise<string> {
  await expect
    .poll(() =>
      photo(page).evaluate((img: HTMLImageElement) => [
        img.naturalWidth,
        img.naturalHeight,
      ]),
    )
    .toEqual([width, height]);
  return (await photo(page).getAttribute('src')) ?? '';
}

test('adds, replaces and removes a photo', async ({ page }) => {
  const address = await openNewRecipe(page, 'Photo pie');
  await expect(photo(page)).toBeHidden();
  await choose(page, 'Add photo', await drawPhoto(page, 3000, 1500));
  // Shrunk to fit
  const first = await expectPhoto(page, 1600, 800);

  await page.reload();
  await page.getByRole('button', { name: 'Photo pie' }).click();
  expect(await expectPhoto(page, 1600, 800)).toBe(first);

  // Small enough already, so not enlarged
  await choose(page, 'Replace photo', await drawPhoto(page, 40, 20));
  const second = await expectPhoto(page, 40, 20);
  expect((await page.request.get(first)).status()).toBe(404);

  await chooseMore(page, 'Remove photo');
  const dialog = page.getByRole('dialog', { name: 'Remove photo?' });
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toBeHidden();
  await expect(photo(page)).toBeVisible();

  await chooseMore(page, 'Remove photo');
  await dialog.getByRole('button', { name: 'Remove' }).click();
  await expect(photo(page)).toBeHidden();
  expect((await page.request.get(second)).status()).toBe(404);
  expect(await (await page.request.get(address)).json()).toMatchObject({
    photoFilename: null,
  });
});

test('turns a photo upright and removes hidden data', async ({ page }) => {
  await openNewRecipe(page, 'Sideways stew');
  const original = rotated(await drawPhoto(page, 60, 30));
  expect(original.buffer.includes('Exif')).toBe(true);
  await choose(page, 'Add photo', original);

  const saved = await page.request.get(await expectPhoto(page, 30, 60));
  expect(saved.headers()['content-type']).toBe('image/jpeg');
  expect((await saved.body()).includes('Exif')).toBe(false);
});

test('explains files that can’t be used', async ({ page }) => {
  await openNewRecipe(page, 'Unpictured pasta');
  let uploads = 0;
  page.on('request', (request) => {
    if (request.method() === 'PUT') uploads += 1;
  });

  const fake = { name: 'fake.jpg', mimeType: 'image/jpeg' };
  await choose(page, 'Add photo', { ...fake, buffer: Buffer.from('text') });
  await expect(page.getByRole('alert')).toContainText('can’t be used');

  const buffer = Buffer.alloc(10 * 1024 * 1024 + 1);
  await choose(page, 'Add photo', { ...fake, buffer });
  await expect(page.getByRole('alert')).toContainText('over 10 MB');
  expect(uploads).toBe(0);
});

test('can try again when saving or removing fails', async ({ page }) => {
  await openNewRecipe(page, 'Flaky pastry');
  const file = await drawPhoto(page, 40, 20);
  await page.route('**/photo', (route) => route.abort());
  await choose(page, 'Add photo', file);
  await expect(page.getByRole('alert')).toContainText('couldn’t be saved');

  await page.unroute('**/photo');
  await choose(page, 'Add photo', file);
  await expectPhoto(page, 40, 20);
  await expect(page.getByRole('alert')).toBeHidden();

  await page.route('**/photo', (route) => route.abort());
  await chooseMore(page, 'Remove photo');
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Remove' })
    .click();
  await expect(page.getByRole('alert')).toContainText('couldn’t be removed');
  await expect(photo(page)).toBeVisible();
});

test('shows progress after the menu has closed', async ({ page }) => {
  await openNewRecipe(page, 'Slow souffle');
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route('**/photo', async (route) => {
    await held;
    await route.continue();
  });
  await choose(page, 'Add photo', await drawPhoto(page, 40, 20));

  const status = page.getByRole('status');
  await expect(status).toHaveText('Saving photo…');
  // A second change can't start until the first has finished
  await page.getByRole('button', { name: 'More', exact: true }).click();
  await expect(
    page.getByRole('menuitem', { name: 'Add photo' }),
  ).toBeDisabled();
  await page.keyboard.press('Escape');

  release();
  await expectPhoto(page, 40, 20);
  await expect(status).toBeEmpty();
});

test('says when the recipe has been deleted', async ({ page }) => {
  const address = await openNewRecipe(page, 'Vanishing vindaloo');
  expect((await page.request.delete(address)).status()).toBe(204);
  await choose(page, 'Add photo', await drawPhoto(page, 40, 20));

  await expect(page.getByRole('alert')).toContainText('no longer exists');
});

test('fits a photo on a phone screen', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await openNewRecipe(page, 'Wide waffles');
  await choose(page, 'Add photo', await drawPhoto(page, 2000, 1000));
  await expectPhoto(page, 1600, 800);

  const overflow = await page
    .locator('html')
    .evaluate((html) => html.scrollWidth - html.clientWidth);
  expect(overflow).toBe(0);
});

/** Goes back to the list and finds a recipe's row there. */
async function backToRow(page: Page, title: string) {
  await page.getByRole('button', { name: 'Back to recipes' }).click();
  const row = page.getByRole('button', { name: title });
  await expect(row).toBeVisible();
  // It has no name or role, because it is decorative
  return { row, thumbnail: row.locator('img') };
}

test('shows the current photo in the list', async ({ page }) => {
  const title = 'Listed lasagne';
  await openNewRecipe(page, title);
  const { row, thumbnail } = await backToRow(page, title);
  await expect(thumbnail).toBeHidden();
  const titleBefore = await row.getByText(title).boundingBox();

  await row.click();
  await choose(page, 'Add photo', await drawPhoto(page, 400, 100));
  const first = await expectPhoto(page, 400, 100);
  await backToRow(page, title);
  await expect(thumbnail).toHaveAttribute('src', first);
  // Cropped to a square, whatever the photo's shape
  expect(await thumbnail.boundingBox()).toMatchObject({
    width: 60,
    height: 60,
  });
  // The title doesn't move sideways, so rows with and without photos line up
  const titleAfter = await row.getByText(title).boundingBox();
  expect(titleAfter?.x).toBe(titleBefore?.x);

  await row.click();
  await expectPhoto(page, 400, 100);
  await choose(page, 'Replace photo', await drawPhoto(page, 40, 20));
  const second = await expectPhoto(page, 40, 20);
  await backToRow(page, title);
  await expect(thumbnail).toHaveAttribute('src', second);
});

test('shows a cooking pot if a thumbnail fails to load', async ({ page }) => {
  const title = 'Broken brownies';
  await openNewRecipe(page, title);
  await choose(page, 'Add photo', await drawPhoto(page, 40, 20));
  await expectPhoto(page, 40, 20);

  await page.route('**/api/photos/*', (route) => route.abort());
  await page.reload();
  const row = page.getByRole('button', { name: title });
  await expect(row).toBeVisible();
  await expect(row.locator('img')).toHaveCount(0);
  await expect(row.locator('svg')).toBeVisible();
});
