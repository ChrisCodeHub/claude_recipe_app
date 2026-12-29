import { describe, expect, it } from 'vitest';
import { createApp } from '../app.ts';
import { openDatabase } from '../database.ts';
import { start } from './start.ts';
import { tempDir } from './tempDir.ts';

type Recipe = { title: string; ingredients?: string[]; tags?: string[] };

/** Starts the API with these recipes, added in order. */
async function startApi(recipes: Recipe[]) {
  const url = `${await start(createApp(openDatabase(':memory:'), tempDir()))}/api/recipes`;

  for (const { title, ingredients = ['salt'], tags = [] } of recipes) {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        title,
        ingredients: ingredients.map((name) => ({
          // Not searched, because corrections only change the name
          originalText: 'as typed',
          quantity: null,
          unit: null,
          name,
        })),
        steps: ['Cook slowly'],
        tags,
      }),
    });
    expect(res.status).toBe(201);
  }

  /** Lists the titles found, in order. */
  async function find(search: string, tags: string[] = []): Promise<string[]> {
    const query = new URLSearchParams({ search });
    for (const tag of tags) query.append('tag', tag);
    const res = await fetch(`${url}?${query.toString()}`);
    expect(res.status).toBe(200);
    return ((await res.json()) as Recipe[]).map(({ title }) => title);
  }

  return { url, find };
}

describe('searching recipes', () => {
  const recipes = [
    { title: 'Roast chicken', ingredients: ['whole chicken', 'Lemon'] },
    { title: 'Crème brûlée', ingredients: ['eggs'], tags: ['pudding'] },
    { title: 'Lemonade', ingredients: ['sugar', 'water'] },
  ];

  it.each([
    ['part of a title', 'roas', ['Roast chicken']],
    ['part of an ingredient name', 'wat', ['Lemonade']],
    ['part of a tag', 'pudd', ['Crème brûlée']],
    ['any field, newest first', 'lemon', ['Lemonade', 'Roast chicken']],
    ['a different case', 'ROAST', ['Roast chicken']],
    ['a different case of an accented letter', 'CRÈME', ['Crème brûlée']],
    ['every word, in different fields', 'lemon roast', ['Roast chicken']],
    ['only some of the words', 'lemon pudding', []],
    ['words across extra spaces', '  roast   chicken ', ['Roast chicken']],
    ['the original ingredient line', 'typed', []],
    ['a step', 'slowly', []],
  ])('handles %s', async (_case, search, titles) => {
    const { find } = await startApi(recipes);

    expect(await find(search)).toEqual(titles);
  });

  it('lists everything for a blank search', async () => {
    const { find } = await startApi(recipes);

    expect(await find('  ')).toHaveLength(3);
  });

  it.each(['%', '_', '"', "'", '\\'])('finds a literal %s', async (symbol) => {
    const { find } = await startApi([
      { title: `Some${symbol}thing` },
      { title: 'Plain' },
    ]);

    expect(await find(symbol)).toEqual([`Some${symbol}thing`]);
  });

  it('accepts a very long search', async () => {
    const { find } = await startApi(recipes);

    expect(await find('a '.repeat(3000))).toEqual([
      'Lemonade',
      'Roast chicken',
    ]);
  });
});

describe('filtering recipes by tag', () => {
  // Fewer matches are newer, so that ranking and age give different orders
  const recipes = [
    { title: 'All', tags: ['soup', 'quick', 'vegan'] },
    { title: 'Soup and quick', tags: ['soup', 'quick'] },
    { title: 'Quick and vegan', tags: ['quick', 'vegan', 'other'] },
    { title: 'Only soup', tags: ['soup'] },
    { title: 'None' },
  ];

  it.each([
    ['one tag', ['soup'], ['Only soup', 'Soup and quick', 'All']],
    ['both of two tags', ['soup', 'quick'], ['Soup and quick', 'All']],
    [
      'at least two of three tags, best first and then newest',
      ['soup', 'quick', 'vegan'],
      ['All', 'Quick and vegan', 'Soup and quick'],
    ],
    [
      'at least two of four tags',
      ['soup', 'quick', 'vegan', 'other'],
      ['Quick and vegan', 'All', 'Soup and quick'],
    ],
    ['a tag in another case', [' VEGAN '], ['Quick and vegan', 'All']],
    [
      'a repeated tag once',
      ['soup', 'Soup', 'soup'],
      ['Only soup', 'Soup and quick', 'All'],
    ],
    ['whole tags only', ['sou'], []],
    ['an unknown tag', ['missing'], []],
  ])('finds %s', async (_case, tags, titles) => {
    const { find } = await startApi(recipes);

    expect(await find('', tags)).toEqual(titles);
  });

  it('needs both the text and the tags to match', async () => {
    const { find } = await startApi(recipes);

    // "Quick and vegan" would rank second without the text
    expect(await find('soup', ['soup', 'quick', 'vegan'])).toEqual([
      'All',
      'Soup and quick',
    ]);
  });

  it('returns all of each recipe’s tags, sorted', async () => {
    const { url } = await startApi(recipes);
    const res = await fetch(`${url}?tag=other`);

    expect(await res.json()).toMatchObject([
      { title: 'Quick and vegan', tags: ['other', 'quick', 'vegan'] },
    ]);
  });
});

describe('an invalid query', () => {
  it.each([
    ['a repeated search', 'search=a&search=b', 'search'],
    ['a blank tag', 'tag=', 'tag.0'],
    ['a blank tag among others', 'tag=soup&tag=%20', 'tag.1'],
  ])('returns a 400 for %s', async (_problem, query, path) => {
    const { url } = await startApi([]);
    const res = await fetch(`${url}?${query}`);

    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ issues: [{ in: 'query', path }] });
  });
});
