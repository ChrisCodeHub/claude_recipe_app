/**
 * Adds sample recipes to the running app, for judging how the page looks.
 *
 *   node scripts/add-sample-recipes.ts            adds them
 *   node scripts/add-sample-recipes.ts --remove   deletes the ones it added
 *
 * Set RECIPE_APP_URL to use an app at another address.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import { z } from 'zod';
import { parseIngredient } from '../shared/parseIngredient.ts';
import { newRecipeSchema, recipeSummarySchema } from '../shared/recipe.ts';
import {
  SAMPLE_RECIPES,
  type SamplePhoto,
  type SampleRecipe,
} from './sampleRecipes.ts';

const APP_URL = process.env.RECIPE_APP_URL || 'http://127.0.0.1:3000';
const RECORD = join(import.meta.dirname, '..', 'data', 'sample-recipes.json');

const SIZES = {
  landscape: [1600, 1200],
  portrait: [1200, 1600],
  square: [1200, 1200],
  wide: [1600, 600],
} as const;

// What this script added, by app address, so that only that is ever removed
const recordSchema = z.record(
  z.string(),
  z.array(z.object({ id: z.int(), title: z.string() })),
);
type Added = z.output<typeof recordSchema>[string];

async function add(): Promise<void> {
  // Checked first, so that a mistake in one recipe stops before any are added
  const samples = SAMPLE_RECIPES.map((sample) => ({
    photo: sample.photo,
    recipe: newRecipeSchema.parse(toRecipe(sample)),
  }));
  const existing = new Set((await listRecipes()).map(({ title }) => title));
  const added = readRecord();
  const browser = await chromium.launch();
  let count = 0;

  try {
    for (const [index, { photo, recipe }] of samples.entries()) {
      if (existing.has(recipe.title)) {
        console.log(`Skipped, already there: ${recipe.title}`);
        continue;
      }
      const res = await request('POST', '/api/recipes', {
        type: 'application/json',
        data: JSON.stringify(recipe),
      });
      const { id, title } = recipeSummarySchema.parse(await res.json());
      // Recorded one by one, so that a later failure can still be undone
      added.push({ id, title });
      writeRecord(added);
      count += 1;

      if (photo) {
        const [width, height] = SIZES[photo.shape];
        const page = await browser.newPage({ viewport: { width, height } });
        await page.setContent(drawFood(photo, index + 1));
        const data = await page.screenshot({ type: 'jpeg', quality: 85 });
        await page.close();
        await request('PUT', `/api/recipes/${id}/photo`, {
          type: 'image/jpeg',
          data: new Uint8Array(data),
        });
      }
      console.log(`Added${photo ? ' with a photo' : ''}: ${title}`);
    }
  } finally {
    await browser.close();
  }
  console.log(`\nAdded ${count} of ${samples.length} sample recipes.`);
}

async function remove(): Promise<void> {
  const titles = new Map(
    (await listRecipes()).map(({ id, title }) => [id, title]),
  );
  let left = readRecord();
  let count = 0;

  for (const { id, title } of left) {
    // Both must match, so a renamed sample or a restored backup is left alone
    if (titles.get(id) === title) {
      await request('DELETE', `/api/recipes/${id}`);
      count += 1;
      console.log(`Deleted: ${title}`);
    } else {
      console.log(`Left alone, deleted or renamed since: ${title}`);
    }
    left = left.filter((sample) => sample.id !== id);
    writeRecord(left);
  }
  console.log(`\nDeleted ${count} sample recipes.`);
}

function toRecipe(sample: SampleRecipe) {
  return {
    ...sample,
    ingredients: sample.ingredients.split('\n').map(parseIngredient),
    steps: sample.steps.split('\n'),
  };
}

async function listRecipes() {
  const res = await request('GET', '/api/recipes');
  return z.array(recipeSummarySchema).parse(await res.json());
}

async function request(
  method: string,
  path: string,
  body?: { type: string; data: string | Uint8Array<ArrayBuffer> },
): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(`${APP_URL}${path}`, {
      method,
      headers: body && { 'content-type': body.type },
      body: body?.data,
    });
  } catch (error) {
    throw new Error(`No answer from ${APP_URL}. Is the app running?`, {
      cause: error,
    });
  }
  if (!res.ok) {
    throw new Error(
      `${method} ${path} failed with ${res.status}: ${await res.text()}`,
    );
  }
  return res;
}

function readWholeRecord(): z.output<typeof recordSchema> {
  let text: string;
  try {
    text = readFileSync(RECORD, 'utf8');
  } catch {
    // Nothing has been added yet
    return {};
  }
  return recordSchema.parse(JSON.parse(text));
}

function readRecord(): Added {
  return readWholeRecord()[APP_URL] ?? [];
}

function writeRecord(added: Added): void {
  const record = { ...readWholeRecord(), [APP_URL]: added };
  writeFileSync(RECORD, `${JSON.stringify(record, null, 2)}\n`);
}

/** Draws a plate of food, as a page that fills the window. */
function drawFood(
  { shape, background, food, pieces }: SamplePhoto,
  seed: number,
): string {
  const [width, height] = SIZES[shape];
  const random = seededRandom(seed);
  const [x, y, radius] = [
    width / 2,
    height / 2,
    Math.min(width, height) * 0.43,
  ];

  const scattered = Array.from({ length: 70 }, (_, index) => {
    // The square root spreads the pieces evenly instead of crowding the middle
    const distance = Math.sqrt(random()) * radius * 0.66;
    const angle = random() * 2 * Math.PI;
    const cx = Math.round(x + distance * Math.cos(angle));
    const cy = Math.round(y + distance * Math.sin(angle));
    const rx = Math.round(radius * (0.04 + random() * 0.09));
    const ry = Math.round(rx * (0.45 + random() * 0.55));
    const turn = Math.round(random() * 180);
    const fill = pieces[index % pieces.length];
    return `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}" transform="rotate(${turn} ${cx} ${cy})" filter="url(#lift)"/>`;
  });

  return `<style>body { margin: 0 } svg { display: block }</style>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
  <defs>
    <radialGradient id="light" cx="30%" cy="20%" r="100%">
      <stop offset="0" stop-color="white" stop-opacity="0.35"/>
      <stop offset="1" stop-color="black" stop-opacity="0.3"/>
    </radialGradient>
    <filter id="lift"><feDropShadow dx="2" dy="4" stdDeviation="4" flood-opacity="0.35"/></filter>
    <filter id="plate"><feDropShadow dx="6" dy="16" stdDeviation="20" flood-opacity="0.45"/></filter>
  </defs>
  <rect width="100%" height="100%" fill="${background}"/>
  <rect width="100%" height="100%" fill="url(#light)"/>
  <circle cx="${x}" cy="${y}" r="${radius}" fill="#faf8f4" filter="url(#plate)"/>
  <circle cx="${x}" cy="${y}" r="${radius * 0.82}" fill="#ece8e0"/>
  <circle cx="${x}" cy="${y}" r="${radius * 0.77}" fill="${food}"/>
  ${scattered.join('\n  ')}
</svg>`;
}

/** Gives the same numbers for the same seed, so each photo is repeatable. */
function seededRandom(seed: number): () => number {
  let state = seed * 7919;
  return () => {
    state = (state * 48271) % 2147483647;
    return state / 2147483647;
  };
}

try {
  if (process.argv.includes('--remove')) await remove();
  else await add();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
