import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import express, { Router } from 'express';
import { z } from 'zod';
import {
  PHOTO_MAX_BYTES,
  photoParamsSchema,
  type PhotoExtension,
  type SavedPhoto,
} from '../shared/photo.ts';
import { recipeParamsSchema } from '../shared/recipe.ts';
import {
  deletePhoto,
  newPhotoFilename,
  photoType,
  writePhoto,
} from './photoFiles.ts';
import { recipeNotFound } from './recipes.ts';
import { validated } from './validate.ts';

const UNSUPPORTED = 'Must be a JPEG, PNG or WebP image';

type Photo = { data: Buffer; extension: PhotoExtension };

/** Checks the content itself, because the claimed type could be wrong. */
const photoSchema = z
  .instanceof(Buffer, { error: UNSUPPORTED })
  .transform((data, context): Photo => {
    const extension = photoType(data);
    if (extension) return { data, extension };
    context.addIssue({ code: 'custom', message: UNSUPPORTED });
    return z.NEVER;
  });

export function photoRoutes(db: DatabaseSync, dir: string): Router {
  const router = Router();

  router.put(
    '/recipes/:id/photo',
    express.raw({ type: 'image/*', limit: PHOTO_MAX_BYTES }),
    validated(
      { params: recipeParamsSchema, body: photoSchema },
      ({ params, body }, _req, res) => {
        const saved = savePhoto(db, dir, params.id, body);
        if (saved) res.json(saved);
        else recipeNotFound(res);
      },
    ),
  );

  router.delete(
    '/recipes/:id/photo',
    validated({ params: recipeParamsSchema }, ({ params }, _req, res) => {
      if (removePhoto(db, dir, params.id)) res.status(204).end();
      else recipeNotFound(res);
    }),
  );

  router.get(
    '/photos/:filename',
    validated({ params: photoParamsSchema }, ({ params }, _req, res) => {
      if (!existsSync(join(dir, params.filename))) {
        res.status(404).json({ error: 'Photo not found' });
        return;
      }
      // Never changes, because a replacement gets a new name
      res.sendFile(params.filename, {
        root: dir,
        maxAge: '1y',
        immutable: true,
      });
    }),
  );

  return router;
}

/** Adds or replaces a recipe's photo. Returns null if the recipe is missing. */
function savePhoto(
  db: DatabaseSync,
  dir: string,
  id: number,
  { data, extension }: Photo,
): SavedPhoto | null {
  const old = findPhoto(db, id);
  if (old === undefined) return null;

  const photoFilename = newPhotoFilename(extension);
  try {
    writePhoto(dir, photoFilename, data);
    setPhoto(db, id, photoFilename);
  } catch (error) {
    deletePhoto(dir, photoFilename);
    throw error;
  }
  // Last, so that a failure above leaves the old photo in place
  deletePhoto(dir, old);
  return { photoFilename };
}

/** Removes a recipe's photo, if any. Returns false if the recipe is missing. */
function removePhoto(db: DatabaseSync, dir: string, id: number): boolean {
  const old = findPhoto(db, id);
  if (old === undefined) return false;

  if (old !== null) {
    setPhoto(db, id, null);
    deletePhoto(dir, old);
  }
  return true;
}

/** Returns null for a recipe without a photo, or undefined for no recipe. */
function findPhoto(db: DatabaseSync, id: number): string | null | undefined {
  const row = db
    .prepare('SELECT photo_filename FROM recipe WHERE id = ?')
    .get(id);
  return row && z.string().nullable().parse(row.photo_filename);
}

function setPhoto(db: DatabaseSync, id: number, filename: string | null): void {
  db.prepare(
    'UPDATE recipe SET photo_filename = ?, updated_at = ? WHERE id = ?',
  ).run(filename, new Date().toISOString(), id);
}
