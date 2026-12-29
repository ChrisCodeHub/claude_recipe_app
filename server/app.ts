import type { DatabaseSync } from 'node:sqlite';
import express, { type ErrorRequestHandler, type Express } from 'express';
import helmet from 'helmet';
import type { Health } from '../shared/health.ts';
import { photoRoutes } from './photos.ts';
import { recipeRoutes } from './recipes.ts';
import { listTags } from './tags.ts';

/**
 * Creates the API, which keeps photos in the given folder. Serves the built page
 * too if given its folder, which can be missing, as it is in development, where
 * Vite serves the page.
 */
export function createApp(
  db: DatabaseSync,
  photosDir: string,
  clientDir?: string,
): Express {
  const app = express();

  app.use(
    helmet({
      // The app is served over plain HTTP on the home network. These two would
      // make browsers switch to HTTPS and fail on every device except the host.
      strictTransportSecurity: false,
      contentSecurityPolicy: {
        directives: { 'upgrade-insecure-requests': null },
      },
    }),
  );
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    const health: Health = { status: 'ok' };
    res.json(health);
  });

  app.use('/api/recipes', recipeRoutes(db, photosDir));
  app.use('/api', photoRoutes(db, photosDir));

  app.get('/api/tags', (_req, res) => {
    res.json(listTags(db));
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  if (clientDir) app.use(express.static(clientDir));

  app.use(errorHandler);
  return app;
}

// Express recognises error handlers by their four parameters
export const errorHandler: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  // Express marks errors caused by the request, such as malformed JSON, with a
  // 4xx status. Their messages are safe to show; anything else stays private.
  if (isClientError(error)) {
    res.status(error.status).json({ error: error.message });
    return;
  }

  console.error(error);
  res.status(500).json({ error: 'Internal server error' });
};

function isClientError(error: unknown): error is Error & { status: number } {
  return (
    error instanceof Error &&
    'status' in error &&
    typeof error.status === 'number' &&
    error.status >= 400 &&
    error.status < 500
  );
}
