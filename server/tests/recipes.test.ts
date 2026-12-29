import type { DatabaseSync } from 'node:sqlite';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app.ts';
import { openDatabase } from '../database.ts';
import { start } from './start.ts';

const soup = {
  title: 'Soup',
  servings: 4,
  prepMinutes: 10,
  cookMinutes: 0,
  ingredients: ['2 carrots', 'salt to taste'],
  steps: ['Chop', 'Boil'],
};

async function startApi(): Promise<{ db: DatabaseSync; url: string }> {
  const db = openDatabase(':memory:');
  const url = await start(createApp(db));
  return { db, url: `${url}/api/recipes` };
}

function post(url: string, body: unknown): Promise<Response> {
  return fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

async function list(url: string): Promise<unknown> {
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

    expect(await list(url)).toEqual([]);
  });

  it('lists recipes newest first', async () => {
    const { url } = await startApi();
    await post(url, soup);
    await post(url, { ...soup, title: 'Bread' });

    expect(await list(url)).toMatchObject([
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
    });
    expect(await list(url)).toEqual([recipe]);
  });

  it('leaves servings and times empty when they are missing', async () => {
    const { url } = await startApi();
    const { title, ingredients, steps } = soup;
    await post(url, { title, ingredients, steps });

    expect(await list(url)).toEqual([
      { id: 1, title, servings: null, prepMinutes: null, cookMinutes: null },
    ]);
  });

  it('keeps ingredient lines exactly as typed, in order', async () => {
    const { db, url } = await startApi();
    await post(url, { ...soup, ingredients: ['  ½ tsp  salt ', '2 eggs'] });

    expect(
      db
        .prepare(
          'SELECT position, original_text, quantity, unit, name FROM ingredient ORDER BY position',
        )
        .all(),
    ).toEqual([
      {
        position: 0,
        original_text: '  ½ tsp  salt ',
        quantity: null,
        unit: null,
        name: '½ tsp  salt',
      },
      {
        position: 1,
        original_text: '2 eggs',
        quantity: null,
        unit: null,
        name: '2 eggs',
      },
    ]);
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

  it.each([
    ['a missing title', { title: undefined }, 'title'],
    ['a blank title', { title: '  ' }, 'title'],
    ['no ingredients', { ingredients: [] }, 'ingredients'],
    ['a blank ingredient', { ingredients: ['egg', ' '] }, 'ingredients.1'],
    ['no steps', { steps: [] }, 'steps'],
    ['a blank step', { steps: ['Boil', ' '] }, 'steps.1'],
    ['zero servings', { servings: 0 }, 'servings'],
    ['fractional servings', { servings: 1.5 }, 'servings'],
    ['negative preparation time', { prepMinutes: -1 }, 'prepMinutes'],
    ['fractional cooking time', { cookMinutes: 0.5 }, 'cookMinutes'],
    ['a number sent as text', { cookMinutes: '20' }, 'cookMinutes'],
  ])('returns a 400 for %s', async (_problem, change, path) => {
    const { db, url } = await startApi();
    const res = await post(url, { ...soup, ...change });

    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ issues: [{ in: 'body', path }] });
    expect(count(db, 'recipe')).toBe(0);
  });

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
