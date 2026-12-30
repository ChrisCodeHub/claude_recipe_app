import { expect, test, type Page } from '@playwright/test';
import { listedRecipe } from './listedRecipe.ts';

// The tests share one database, so each uses its own recipe title

// From the table in SPEC.md, as browsers report them
const COLOURS = {
  light: {
    background: 'rgb(255, 244, 227)',
    text: 'rgb(59, 26, 42)',
    banner: 'rgb(238, 176, 68)',
    placeholder: 'rgb(246, 207, 140)',
    accent: 'rgb(109, 33, 66)',
  },
  dark: {
    background: 'rgb(37, 19, 28)',
    text: 'rgb(253, 235, 214)',
    banner: 'rgb(90, 28, 57)',
    placeholder: 'rgb(92, 58, 40)',
    accent: 'rgb(243, 184, 86)',
  },
} as const;

type Scheme = keyof typeof COLOURS;

/** Adds a recipe through the API, then opens the list. */
async function openList(page: Page, title: string) {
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

  await page.goto('/');
  const row = listedRecipe(page, title);
  await expect(row).toBeVisible();
  return row;
}

async function expectPageColours(page: Page, scheme: Scheme): Promise<void> {
  const { background, text, banner } = COLOURS[scheme];
  const body = page.locator('body');
  const header = page.getByRole('banner');
  await expect(body).toHaveCSS('background-color', background);
  await expect(body).toHaveCSS('color', text);
  await expect(header).toHaveCSS('background-color', banner);
  await expect(header).toHaveCSS('color', text);
}

async function expectNoSidewaysScroll(page: Page): Promise<void> {
  const overflow = await page
    .locator('html')
    .evaluate((html) => html.scrollWidth - html.clientWidth);
  expect(overflow).toBe(0);
}

for (const scheme of ['light', 'dark'] as const) {
  test(`uses the ${scheme} colours`, async ({ page }) => {
    const title = `Themed ${scheme} tart`;
    await page.emulateMedia({ colorScheme: scheme });
    const row = await openList(page, title);

    await expectPageColours(page, scheme);
    await expect(page.getByRole('button', { name: 'Add recipe' })).toHaveCSS(
      'background-color',
      COLOURS[scheme].accent,
    );
    // The square for a missing photo, which has no name or role
    await expect(row.locator('> span').first()).toHaveCSS(
      'background-color',
      COLOURS[scheme].placeholder,
    );

    await row.click();
    await expect(page.getByRole('heading', { name: title })).toBeVisible();
    await expectPageColours(page, scheme);
  });
}

test('changes colours when the device setting changes', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  await expectPageColours(page, 'light');

  await page.emulateMedia({ colorScheme: 'dark' });
  await expectPageColours(page, 'dark');
});

test('serves its own fonts and contacts no other site', async ({
  page,
  baseURL,
}) => {
  const elsewhere: string[] = [];
  page.on('request', (request) => {
    const { protocol, origin } = new URL(request.url());
    if (protocol !== 'data:' && origin !== baseURL) {
      elsewhere.push(request.url());
    }
  });
  const title = 'Lettered linguine';
  const row = await openList(page, title);
  await row.click();
  const heading = page.getByRole('heading', { name: title });
  await expect(heading).toHaveCSS('font-family', /^"Gabarito Variable"/);
  await expect(page.locator('body')).toHaveCSS(
    'font-family',
    /^"Figtree Variable"/,
  );

  // The names above are used even if the files can't be loaded
  const loaded = await page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts]
      .filter(({ status }) => status === 'loaded')
      .map(({ family }) => family.replaceAll('"', ''));
  });
  expect(loaded).toContain('Gabarito Variable');
  expect(loaded).toContain('Figtree Variable');
  expect(elsewhere).toEqual([]);
});

test('fits the list and recipe on a phone screen', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  const title = 'Narrow noodles with a fairly long title for a small screen';
  const row = await openList(page, title);
  await expectNoSidewaysScroll(page);

  await row.click();
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
  await expectNoSidewaysScroll(page);
});
