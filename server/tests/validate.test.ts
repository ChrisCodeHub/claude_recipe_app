import express, { type Express } from 'express';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { errorHandler } from '../app.ts';
import { validated } from '../validate.ts';
import { start } from './start.ts';

// No real endpoint validates all three parts, so these tests use their own
function createTestApp(): Express {
  const app = express();
  app.use(express.json());
  app.post(
    '/items/:id',
    validated(
      {
        params: z.object({ id: z.coerce.number().int().positive() }),
        query: z.object({ sort: z.enum(['asc', 'desc']).default('asc') }),
        body: z.object({
          title: z.string().trim().min(1),
          steps: z.array(z.string()),
        }),
      },
      (input, _req, res) => {
        res.json(input);
      },
    ),
  );
  app.use(errorHandler);
  return app;
}

function post(url: string, body: unknown): Promise<Response> {
  return fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

const validBody = { title: 'Soup', steps: ['Boil'] };

afterEach(() => {
  vi.restoreAllMocks();
});

describe('validated', () => {
  it('passes parsed values to the handler', async () => {
    const url = await start(createTestApp());
    const res = await post(`${url}/items/7`, {
      title: '  Soup ',
      steps: ['Boil'],
      unknown: 'dropped',
    });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      params: { id: 7 },
      query: { sort: 'asc' },
      body: validBody,
    });
  });

  it.each([
    ['params', '/items/abc', validBody, 'id'],
    ['query', '/items/7?sort=sideways', validBody, 'sort'],
    ['body', '/items/7', { title: 'Soup', steps: ['Boil', 2] }, 'steps.1'],
  ])('returns a 400 for invalid %s', async (part, path, body, field) => {
    const url = await start(createTestApp());
    const res = await post(`${url}${path}`, body);

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({
      error: 'Invalid request',
      issues: [
        { in: part, path: field, message: expect.any(String) as string },
      ],
    });
  });

  it('returns a 400 when the body is missing', async () => {
    const url = await start(createTestApp());
    const res = await fetch(`${url}/items/7`, { method: 'POST' });

    expect(res.status).toBe(400);
  });

  it('reports every problem at once', async () => {
    const url = await start(createTestApp());
    const res = await post(`${url}/items/abc?sort=sideways`, { title: ' ' });

    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({
      issues: [
        { in: 'params', path: 'id' },
        { in: 'query', path: 'sort' },
        { in: 'body', path: 'title' },
        { in: 'body', path: 'steps' },
      ],
    });
  });

  it('passes errors from async handlers to the error handler', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const app = express();
    app.get(
      '/fail',
      validated({}, async () => {
        await Promise.reject(new Error('secret detail'));
      }),
    );
    app.use(errorHandler);
    const url = await start(app);
    const res = await fetch(`${url}/fail`);

    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: 'Internal server error' });
  });
});
