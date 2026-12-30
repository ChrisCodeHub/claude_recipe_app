import { describe, expect, it } from 'vitest';
import { createApp } from '../app.ts';
import { openDatabase } from '../database.ts';
import { start } from './start.ts';
import { tempDir } from './tempDir.ts';

async function startApi() {
  const url = await start(createApp(openDatabase(':memory:'), tempDir()));

  async function send(method: string, path: string, tags?: string[]) {
    const res = await fetch(`${url}/api/recipes${path}`, {
      method,
      headers: { 'content-type': 'application/json' },
      body: tags && JSON.stringify(recipe(tags)),
    });
    expect(res.ok).toBe(true);
  }

  async function listTags(): Promise<unknown> {
    const res = await fetch(`${url}/api/tags`);
    expect(res.status).toBe(200);
    return res.json();
  }

  return { send, listTags };
}

function recipe(tags: string[]) {
  const salt = { originalText: 'salt', quantity: null, unit: null };
  return {
    title: 'Soup',
    ingredients: [{ ...salt, name: 'salt' }],
    steps: ['Boil'],
    tags,
  };
}

describe('GET /api/tags', () => {
  it('returns an empty list when there are no tags', async () => {
    const { listTags } = await startApi();

    expect(await listTags()).toEqual([]);
  });

  it('lists each tag once with its count, in alphabetical order', async () => {
    const { send, listTags } = await startApi();
    await send('POST', '', ['vegan', 'quick']);
    await send('POST', '', ['soup', 'vegan']);

    expect(await listTags()).toEqual([
      { name: 'quick', count: 1 },
      { name: 'soup', count: 1 },
      { name: 'vegan', count: 2 },
    ]);
  });

  it('leaves out tags that no recipe uses any more', async () => {
    const { send, listTags } = await startApi();
    await send('POST', '', ['vegan', 'quick']);
    await send('POST', '', ['soup', 'vegan']);

    await send('PUT', '/1', ['vegan']);
    expect(await listTags()).toEqual([
      { name: 'soup', count: 1 },
      { name: 'vegan', count: 2 },
    ]);

    await send('DELETE', '/2');
    expect(await listTags()).toEqual([{ name: 'vegan', count: 1 }]);

    // An unused tag can be used again
    await send('PUT', '/1', ['quick']);
    expect(await listTags()).toEqual([{ name: 'quick', count: 1 }]);
  });
});
