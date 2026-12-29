import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import express from 'express';
import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { healthSchema } from '../../shared/health.ts';
import { createApp, errorHandler } from '../app.ts';
import { openDatabase } from '../database.ts';
import { start } from './start.ts';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('GET /api/health', () => {
  it('returns a response matching the shared schema', async () => {
    const url = await start(createApp(openDatabase(':memory:')));
    const res = await fetch(`${url}/api/health`);

    expect(res.status).toBe(200);
    expect(healthSchema.parse(await res.json())).toEqual({ status: 'ok' });
  });
});

describe('security headers', () => {
  it('sets Helmet headers without forcing HTTPS', async () => {
    const url = await start(createApp(openDatabase(':memory:')));
    const { headers } = await fetch(`${url}/api/health`);

    expect(headers.get('x-content-type-options')).toBe('nosniff');
    expect(headers.get('content-security-policy')).toContain(
      "default-src 'self'",
    );
    expect(headers.get('content-security-policy')).not.toContain(
      'upgrade-insecure-requests',
    );
    expect(headers.has('strict-transport-security')).toBe(false);
    expect(headers.has('x-powered-by')).toBe(false);
  });
});

describe('the built page', () => {
  function buildDir(): string {
    const dir = mkdtempSync(join(tmpdir(), 'recipe-app-'));
    onTestFinished(() => rmSync(dir, { recursive: true }));
    writeFileSync(join(dir, 'index.html'), '<title>Recipes</title>');
    return dir;
  }

  it('is served under the content policy', async () => {
    const url = await start(createApp(openDatabase(':memory:'), buildDir()));
    const res = await fetch(url);

    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/html');
    expect(res.headers.has('content-security-policy')).toBe(true);
    expect(await res.text()).toContain('Recipes');
  });

  it('leaves unknown API paths as a JSON 404', async () => {
    const url = await start(createApp(openDatabase(':memory:'), buildDir()));
    const res = await fetch(`${url}/api/missing`);

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'Not found' });
  });

  it('can be missing without stopping the API', async () => {
    const missing = join(buildDir(), 'missing');
    const url = await start(createApp(openDatabase(':memory:'), missing));

    expect((await fetch(`${url}/api/health`)).status).toBe(200);
    expect((await fetch(url)).status).toBe(404);
  });
});

describe('errors', () => {
  it('returns a JSON 404 for an unknown API path', async () => {
    const url = await start(createApp(openDatabase(':memory:')));
    const res = await fetch(`${url}/api/nope`);

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'Not found' });
  });

  it('returns a JSON 400 for malformed JSON', async () => {
    const url = await start(createApp(openDatabase(':memory:')));
    const res = await fetch(`${url}/api/health`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{"title":',
    });

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: expect.any(String) as string });
  });

  it('logs unexpected errors but hides their details', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const app = express();
    app.get('/fail', () => {
      throw new Error('secret detail');
    });
    app.use(errorHandler);
    const url = await start(app);
    const res = await fetch(`${url}/fail`);

    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: 'Internal server error' });
    expect(log).toHaveBeenCalledOnce();
  });
});
