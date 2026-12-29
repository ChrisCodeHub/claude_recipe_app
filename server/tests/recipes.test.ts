import type { DatabaseSync } from 'node:sqlite';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app.ts';
import { openDatabase } from '../database.ts';
import { start } from './start.ts';
import { tempDir } from './tempDir.ts';

const carrots = {
  originalText: '2 carrots',
  quantity: 2,
  unit: null,
  name: 'carrots',
};
const salt = {
  originalText: 'salt to taste',
  quantity: null,
  unit: null,
  name: 'salt to taste',
};
// Unlike anything the parser would return, as if the user had corrected it
const corrected = {
  originalText: '  ½ tsp  sea salt ',
  quantity: 0.75,
  unit: 'tbsp',
  name: 'salt',
};

const soup = {
  title: 'Soup',
  servings: 4,
  prepMinutes: 10,
  cookMinutes: 0,
  ingredients: [carrots, salt],
  steps: ['Chop', 'Boil'],
  tags: ['quick', 'vegan'],
};

// What makes the soup invalid, and where the problem should be reported
const INVALID_CHANGES: [string, object, string][] = [
  ['a missing title', { title: undefined }, 'title'],
  ['a blank title', { title: '  ' }, 'title'],
  ['no ingredients', { ingredients: [] }, 'ingredients'],
  ['an ingredient sent as text', { ingredients: ['egg'] }, 'ingredients.0'],
  ...(
    [
      ['a blank original line', { originalText: ' ' }, 'originalText'],
      ['a missing original line', { originalText: undefined }, 'originalText'],
      ['a zero quantity', { quantity: 0 }, 'quantity'],
      ['a negative quantity', { quantity: -1 }, 'quantity'],
      ['a quantity sent as text', { quantity: '2' }, 'quantity'],
      ['a missing quantity', { quantity: undefined }, 'quantity'],
      ['a unit without a quantity', { quantity: null }, 'quantity'],
      ['an unsupported unit', { unit: 'cup' }, 'unit'],
      ['an empty unit', { unit: '' }, 'unit'],
      ['a missing unit', { unit: undefined }, 'unit'],
      ['a blank ingredient name', { name: ' ' }, 'name'],
      ['a missing ingredient name', { name: undefined }, 'name'],
    ] as const
  ).map(([problem, change, field]): [string, object, string] => [
    problem,
    { ingredients: [salt, { ...corrected, ...change }] },
    `ingredients.1.${field}`,
  ]),
  ['no steps', { steps: [] }, 'steps'],
  ['a blank step', { steps: ['Boil', ' '] }, 'steps.1'],
  ['missing tags', { tags: undefined }, 'tags'],
  ['a blank tag', { tags: ['quick', ' '] }, 'tags.1'],
  ['a tag that is not text', { tags: [1] }, 'tags.0'],
  ['zero servings', { servings: 0 }, 'servings'],
  ['fractional servings', { servings: 1.5 }, 'servings'],
  ['negative preparation time', { prepMinutes: -1 }, 'prepMinutes'],
  ['fractional cooking time', { cookMinutes: 0.5 }, 'cookMinutes'],
  ['a number sent as text', { cookMinutes: '20' }, 'cookMinutes'],
];

const INVALID_IDS = ['0', '-1', '1.5', '1e3', 'soup', '9007199254740993'];

async function startApi(): Promise<{ db: DatabaseSync; url: string }> {
  const db = openDatabase(':memory:');
  const url = await start(createApp(db, tempDir()));
  return { db, url: `${url}/api/recipes` };
}

function send(method: string, url: string, body: unknown): Promise<Response> {
  return fetch(url, {
    method,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

function post(url: string, body: unknown): Promise<Response> {
  return send('POST', url, body);
}

function put(url: string, body: unknown): Promise<Response> {
  return send('PUT', url, body);
}

function remove(url: string): Promise<Response> {
  return fetch(url, { method: 'DELETE' });
}

async function getJson(url: string): Promise<unknown> {
  const res = await fetch(url);
  expect(res.status).toBe(200);
  return res.json();
}

function count(db: DatabaseSync, table: string): unknown {
  return db.prepare(`SELECT count(*) AS n FROM ${table}`).get()?.n;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('GET /api/recipes', () => {
  it('returns an empty list when there are no recipes', async () => {
    const { url } = await startApi();

    expect(await getJson(url)).toEqual([]);
  });

  it('lists recipes newest first', async () => {
    const { url } = await startApi();
    await post(url, soup);
    await post(url, { ...soup, title: 'Bread' });

    expect(await getJson(url)).toMatchObject([
      { title: 'Bread' },
      { title: 'Soup' },
    ]);
  });
});

describe('POST /api/recipes', () => {
  it('returns the new recipe as it appears in the list', async () => {
    const { url } = await startApi();
    const res = await post(url, { ...soup, title: '  Soup ' });
    const recipe: unknown = await res.json();

    expect(res.status).toBe(201);
    expect(recipe).toEqual({
      id: 1,
      title: 'Soup',
      servings: 4,
      prepMinutes: 10,
      cookMinutes: 0,
      photoFilename: null,
      tags: soup.tags,
    });
    expect(await getJson(url)).toEqual([recipe]);
  });

  it('leaves servings and times empty when they are missing', async () => {
    const { url } = await startApi();
    const { title, ingredients, steps, tags } = soup;
    await post(url, { title, ingredients, steps, tags });

    expect(await getJson(url)).toEqual([
      {
        id: 1,
        title,
        servings: null,
        prepMinutes: null,
        cookMinutes: null,
        photoFilename: null,
        tags,
      },
    ]);
  });

  it('saves corrected values beside the exact original line, in order', async () => {
    const { db, url } = await startApi();
    await post(url, { ...soup, ingredients: [corrected, salt] });

    expect(
      db
        .prepare(
          'SELECT position, original_text, quantity, unit, name FROM ingredient ORDER BY position',
        )
        .all(),
    ).toEqual([
      {
        position: 0,
        original_text: '  ½ tsp  sea salt ',
        quantity: 0.75,
        unit: 'tbsp',
        name: 'salt',
      },
      {
        position: 1,
        original_text: 'salt to taste',
        quantity: null,
        unit: null,
        name: 'salt to taste',
      },
    ]);
  });

  it('trims the name but not the original line', async () => {
    const { url } = await startApi();
    await post(url, {
      ...soup,
      ingredients: [{ ...corrected, name: ' salt ' }],
    });

    expect(await getJson(`${url}/1`)).toMatchObject({
      ingredients: [corrected],
    });
  });

  it('keeps steps in order', async () => {
    const { db, url } = await startApi();
    await post(url, soup);

    expect(
      db.prepare('SELECT position, text FROM step ORDER BY position').all(),
    ).toEqual([
      { position: 0, text: 'Chop' },
      { position: 1, text: 'Boil' },
    ]);
  });

  it('stores tags trimmed, in lower case and without repeats', async () => {
    const { url } = await startApi();
    await post(url, { ...soup, tags: [' Vegan ', 'CRÈME', 'vegan', 'crème'] });

    expect(await getJson(`${url}/1`)).toMatchObject({
      tags: ['crème', 'vegan'],
    });
  });

  it('accepts a recipe without tags', async () => {
    const { url } = await startApi();

    expect((await post(url, { ...soup, tags: [] })).status).toBe(201);
    expect(await getJson(`${url}/1`)).toMatchObject({ tags: [] });
  });

  it('shares a tag between recipes', async () => {
    const { db, url } = await startApi();
    await post(url, soup);
    await post(url, { ...soup, tags: ['Vegan'] });

    expect(count(db, 'tag')).toBe(2);
    expect(count(db, 'recipe_tag')).toBe(3);
  });

  it.each(INVALID_CHANGES)(
    'returns a 400 for %s',
    async (_problem, change, path) => {
      const { db, url } = await startApi();
      const res = await post(url, { ...soup, ...change });

      expect(res.status).toBe(400);
      expect(await res.json()).toMatchObject({
        issues: [{ in: 'body', path }],
      });
      expect(count(db, 'recipe')).toBe(0);
    },
  );

  it('saves nothing if part of the recipe fails to save', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { db, url } = await startApi();
    db.exec(`
      CREATE TRIGGER fail BEFORE INSERT ON step WHEN NEW.position = 1
      BEGIN SELECT RAISE(ABORT, 'test failure'); END
    `);

    expect((await post(url, soup)).status).toBe(500);
    expect(count(db, 'recipe')).toBe(0);
    expect(count(db, 'ingredient')).toBe(0);
    expect(count(db, 'step')).toBe(0);

    // The failed save must not stop later ones
    db.exec('DROP TRIGGER fail');
    expect((await post(url, soup)).status).toBe(201);
  });
});

describe('GET /api/recipes/:id', () => {
  it('returns the whole recipe, with its ingredients and steps in order', async () => {
    const { url } = await startApi();
    const ingredients = [corrected, salt, carrots];
    await post(url, { ...soup, ingredients });
    await post(url, { ...soup, title: 'Bread' });

    expect(await getJson(`${url}/1`)).toEqual({
      id: 1,
      photoFilename: null,
      ...soup,
      ingredients,
    });
  });

  it('returns ingredients saved before lines were parsed', async () => {
    const { db, url } = await startApi();
    await post(url, soup);
    db.exec(`
      UPDATE ingredient SET quantity = NULL, unit = NULL, name = '2 carrots'
      WHERE position = 0
    `);

    expect(await getJson(`${url}/1`)).toMatchObject({
      ingredients: [{ ...carrots, quantity: null, name: '2 carrots' }, salt],
    });
  });

  it('returns a 404 for a missing recipe', async () => {
    const { url } = await startApi();
    const res = await fetch(`${url}/1`);

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'Recipe not found' });
  });

  it.each(INVALID_IDS)('returns a 400 for the id %s', async (id) => {
    const { url } = await startApi();
    const res = await fetch(`${url}/${id}`);

    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({
      issues: [{ in: 'params', path: 'id' }],
    });
  });
});

describe('PUT /api/recipes/:id', () => {
  const stew = {
    title: 'Stew',
    servings: null,
    prepMinutes: 5,
    cookMinutes: 90,
    ingredients: [corrected, carrots, salt],
    steps: ['Simmer'],
    tags: ['slow', 'vegan'],
  };

  it('replaces the whole recipe and leaves others alone', async () => {
    const { db, url } = await startApi();
    await post(url, soup);
    await post(url, { ...soup, title: 'Bread' });
    const res = await put(`${url}/1`, stew);

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      id: 1,
      title: 'Stew',
      servings: null,
      prepMinutes: 5,
      cookMinutes: 90,
      photoFilename: null,
      tags: stew.tags,
    });
    expect(await getJson(`${url}/1`)).toEqual({
      id: 1,
      photoFilename: null,
      ...stew,
    });
    expect(await getJson(`${url}/2`)).toEqual({
      id: 2,
      photoFilename: null,
      ...soup,
      title: 'Bread',
    });
    // No lines of the old soup are left behind
    expect(count(db, 'ingredient')).toBe(5);
    expect(count(db, 'step')).toBe(3);
    expect(count(db, 'recipe_tag')).toBe(4);
  });

  it('changes when the recipe was updated, but not created', async () => {
    const { db, url } = await startApi();
    await post(url, soup);
    const old = '2020-01-01T00:00:00.000Z';
    db.prepare('UPDATE recipe SET created_at = ?, updated_at = ?').run(
      old,
      old,
    );
    const before = new Date().toISOString();
    await put(`${url}/1`, stew);

    const row = db.prepare('SELECT created_at, updated_at FROM recipe').get();
    expect(row?.created_at).toBe(old);
    expect(String(row?.updated_at) >= before).toBe(true);
  });

  it('returns a 404 for a missing recipe, without adding it', async () => {
    const { db, url } = await startApi();

    expect((await put(`${url}/1`, stew)).status).toBe(404);
    expect(count(db, 'recipe')).toBe(0);
    expect(count(db, 'ingredient')).toBe(0);
  });

  it.each(INVALID_CHANGES)(
    'returns a 400 for %s, changing nothing',
    async (_problem, change, path) => {
      const { url } = await startApi();
      await post(url, soup);
      const res = await put(`${url}/1`, { ...stew, ...change });

      expect(res.status).toBe(400);
      expect(await res.json()).toMatchObject({
        issues: [{ in: 'body', path }],
      });
      expect(await getJson(`${url}/1`)).toEqual({
        id: 1,
        photoFilename: null,
        ...soup,
      });
    },
  );

  it.each(INVALID_IDS)('returns a 400 for the id %s', async (id) => {
    const { url } = await startApi();

    expect((await put(`${url}/${id}`, stew)).status).toBe(400);
  });

  it('keeps the old recipe if part of the new one fails to save', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { db, url } = await startApi();
    await post(url, soup);
    db.exec(`
      CREATE TRIGGER fail BEFORE INSERT ON step
      BEGIN SELECT RAISE(ABORT, 'test failure'); END
    `);

    expect((await put(`${url}/1`, stew)).status).toBe(500);
    expect(await getJson(`${url}/1`)).toEqual({
      id: 1,
      photoFilename: null,
      ...soup,
    });
  });
});

describe('DELETE /api/recipes/:id', () => {
  it('deletes the recipe and its lines, and leaves others alone', async () => {
    const { db, url } = await startApi();
    await post(url, soup);
    await post(url, { ...soup, title: 'Bread' });
    const res = await remove(`${url}/1`);

    expect(res.status).toBe(204);
    expect(await res.text()).toBe('');
    expect((await fetch(`${url}/1`)).status).toBe(404);
    expect(await getJson(url)).toMatchObject([{ id: 2, title: 'Bread' }]);
    expect(await getJson(`${url}/2`)).toMatchObject({
      ingredients: soup.ingredients,
      steps: soup.steps,
      tags: soup.tags,
    });
    expect(count(db, 'ingredient')).toBe(2);
    expect(count(db, 'step')).toBe(2);
    expect(count(db, 'recipe_tag')).toBe(2);
  });

  it('returns a 404 for a missing recipe', async () => {
    const { url } = await startApi();

    expect((await remove(`${url}/1`)).status).toBe(404);
  });

  it.each(INVALID_IDS)('returns a 400 for the id %s', async (id) => {
    const { url } = await startApi();

    expect((await remove(`${url}/${id}`)).status).toBe(400);
  });
});
