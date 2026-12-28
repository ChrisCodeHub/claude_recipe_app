import { once } from 'node:events';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import express, { type Express } from 'express';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { healthSchema } from '../../shared/health.ts';
import { createApp, errorHandler } from '../app.ts';

let server: Server | undefined;

async function start(app: Express): Promise<string> {
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address() as AddressInfo;
  return `http://127.0.0.1:${port}`;
}

afterEach(() => {
  server?.close();
  server = undefined;
  vi.restoreAllMocks();
});

describe('GET /api/health', () => {
  it('returns a response matching the shared schema', async () => {
    const url = await start(createApp());
    const res = await fetch(`${url}/api/health`);

    expect(res.status).toBe(200);
    expect(healthSchema.parse(await res.json())).toEqual({ status: 'ok' });
  });
});

describe('security headers', () => {
  it('sets Helmet headers without forcing HTTPS', async () => {
    const url = await start(createApp());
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

describe('errors', () => {
  it('returns a JSON 404 for an unknown API path', async () => {
    const url = await start(createApp());
    const res = await fetch(`${url}/api/nope`);

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'Not found' });
  });

  it('returns a JSON 400 for malformed JSON', async () => {
    const url = await start(createApp());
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
