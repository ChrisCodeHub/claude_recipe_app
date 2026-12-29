import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app.ts';
import { openDatabase } from '../database.ts';
import { start } from './start.ts';
import { tempDir } from './tempDir.ts';

// Only the first bytes are checked, so the rest needn't be a real image
const JPEG = Buffer.from('\xff\xd8\xff\xe0 a jpeg', 'latin1');
const PNG = Buffer.from('\x89PNG\r\n\x1a\n a png', 'latin1');
const WEBP = Buffer.from('RIFF\x01\x02\x03\x04WEBPVP8 ', 'latin1');

const MISSING = '00000000-0000-4000-8000-000000000000.jpg';

const recipe = {
  title: 'Soup',
  ingredients: [
    { originalText: 'salt', quantity: null, unit: null, name: 'salt' },
  ],
  steps: ['Boil'],
  tags: [],
};

/** Starts the API with one recipe, whose id is 1. */
async function startApi() {
  const db = openDatabase(':memory:');
  // Not created yet, as on a new installation
  const dir = join(tempDir(), 'photos');
  const url = `${await start(createApp(db, dir))}/api`;

  function sendRecipe(method: string, path: string): Promise<Response> {
    return fetch(`${url}/recipes${path}`, {
      method,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(recipe),
    });
  }

  function upload(
    data: Buffer,
    { id = '1', type = 'image/jpeg' } = {},
  ): Promise<Response> {
    return fetch(`${url}/recipes/${id}/photo`, {
      method: 'PUT',
      headers: { 'content-type': type },
      body: new Uint8Array(data),
    });
  }

  /** Uploads a photo that should be accepted, and returns its filename. */
  async function uploaded(data: Buffer): Promise<string> {
    const res = await upload(data);
    expect(res.status).toBe(200);
    return ((await res.json()) as { photoFilename: string }).photoFilename;
  }

  /** Returns the photo's filename in the recipe, which the list must match. */
  async function current(): Promise<unknown> {
    const one = (await (await fetch(`${url}/recipes/1`)).json()) as Named;
    const [first] = (await (await fetch(`${url}/recipes`)).json()) as Named[];
    expect(first?.photoFilename).toBe(one.photoFilename);
    return one.photoFilename;
  }

  function files(): string[] {
    return readdirSync(dir);
  }

  expect((await sendRecipe('POST', '')).status).toBe(201);
  return { db, url, sendRecipe, upload, uploaded, current, files };
}

type Named = { photoFilename: unknown };

afterEach(() => {
  vi.restoreAllMocks();
});

describe('PUT /api/recipes/:id/photo', () => {
  it.each([
    ['JPEG', JPEG, 'jpg', 'image/jpeg'],
    ['PNG', PNG, 'png', 'image/png'],
    ['WebP', WEBP, 'webp', 'image/webp'],
  ])('saves a %s image', async (_type, data, extension, contentType) => {
    const { url, uploaded, current } = await startApi();
    expect(await current()).toBeNull();
    // Always sent as image/jpeg, which mustn't affect the saved type
    const filename = await uploaded(data);

    expect(filename).toMatch(new RegExp(`\\.${extension}$`));
    expect(await current()).toBe(filename);

    const res = await fetch(`${url}/photos/${filename}`);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe(contentType);
    expect(res.headers.get('cache-control')).toContain('immutable');
    expect(Buffer.from(await res.arrayBuffer())).toEqual(data);
  });

  it('replaces the old photo and deletes its file', async () => {
    const { uploaded, current, files } = await startApi();
    const first = await uploaded(JPEG);
    const second = await uploaded(JPEG);

    expect(second).not.toBe(first);
    expect(await current()).toBe(second);
    expect(files()).toEqual([second]);
  });

  it.each([
    ['text named as an image', Buffer.from('not an image'), 'image/jpeg'],
    ['an unsupported image', Buffer.from('GIF89a'), 'image/gif'],
    ['an SVG', Buffer.from('<svg/>'), 'image/svg+xml'],
    ['an empty body', Buffer.alloc(0), 'image/jpeg'],
    ['an image sent as another type', JPEG, 'application/octet-stream'],
    ['JSON', Buffer.from('{}'), 'application/json'],
  ])('returns a 400 for %s', async (_problem, data, type) => {
    const { upload, uploaded, current, files } = await startApi();
    const existing = await uploaded(PNG);
    const res = await upload(data, { type });

    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({
      issues: [{ in: 'body', message: 'Must be a JPEG, PNG or WebP image' }],
    });
    expect(await current()).toBe(existing);
    expect(files()).toEqual([existing]);
  });

  it('accepts 10 MB but no more', async () => {
    const { upload, current } = await startApi();
    const largest = Buffer.concat([JPEG], 10 * 1024 * 1024);
    const tooLarge = Buffer.concat([JPEG], largest.length + 1);

    expect((await upload(tooLarge)).status).toBe(413);
    expect(await current()).toBeNull();
    expect((await upload(largest)).status).toBe(200);
  });

  it('returns a 404 for a missing recipe', async () => {
    const { upload } = await startApi();

    expect((await upload(JPEG, { id: '2' })).status).toBe(404);
  });

  it('returns a 400 for an invalid id', async () => {
    const { upload } = await startApi();

    expect((await upload(JPEG, { id: 'soup' })).status).toBe(400);
  });

  it('keeps the old photo if the new one can’t be recorded', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { db, upload, uploaded, current, files } = await startApi();
    const first = await uploaded(JPEG);
    db.exec(`
      CREATE TRIGGER fail BEFORE UPDATE ON recipe
      BEGIN SELECT RAISE(ABORT, 'test failure'); END
    `);

    expect((await upload(PNG)).status).toBe(500);
    expect(await current()).toBe(first);
    expect(files()).toEqual([first]);
  });
});

describe('DELETE /api/recipes/:id/photo', () => {
  function remove(url: string, id = '1'): Promise<Response> {
    return fetch(`${url}/recipes/${id}/photo`, { method: 'DELETE' });
  }

  it('removes the photo and its file, but not the recipe', async () => {
    const { url, uploaded, current, files } = await startApi();
    const filename = await uploaded(JPEG);

    expect((await remove(url)).status).toBe(204);
    expect(await current()).toBeNull();
    expect(files()).toEqual([]);
    expect((await fetch(`${url}/photos/${filename}`)).status).toBe(404);
  });

  it('succeeds if there is no photo to remove', async () => {
    const { url } = await startApi();

    expect((await remove(url)).status).toBe(204);
  });

  it('returns a 404 for a missing recipe and a 400 for an invalid id', async () => {
    const { url } = await startApi();

    expect((await remove(url, '2')).status).toBe(404);
    expect((await remove(url, '0')).status).toBe(400);
  });
});

describe('GET /api/photos/:filename', () => {
  it('returns a JSON 404 for a missing photo', async () => {
    const { url } = await startApi();
    const res = await fetch(`${url}/photos/${MISSING}`);

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'Photo not found' });
  });

  it.each([
    'photo.jpg',
    '..%2Frecipes.db',
    `..%2F${MISSING}`,
    MISSING.replace('jpg', 'svg'),
    `${MISSING}%0A`,
  ])('returns a 400 for the name %s', async (name) => {
    const { url } = await startApi();
    const res = await fetch(`${url}/photos/${name}`);

    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({
      issues: [{ in: 'params', path: 'filename' }],
    });
  });
});

describe('a recipe with a photo', () => {
  it('keeps the photo when it is edited', async () => {
    const { sendRecipe, uploaded, current, files } = await startApi();
    const filename = await uploaded(JPEG);
    const res = await sendRecipe('PUT', '/1');

    expect(await res.json()).toMatchObject({ photoFilename: filename });
    expect(await current()).toBe(filename);
    expect(files()).toEqual([filename]);
  });

  it('takes its file with it when it is deleted', async () => {
    const { url, uploaded, files } = await startApi();
    await uploaded(JPEG);
    const res = await fetch(`${url}/recipes/1`, { method: 'DELETE' });

    expect(res.status).toBe(204);
    expect(files()).toEqual([]);
  });
});
