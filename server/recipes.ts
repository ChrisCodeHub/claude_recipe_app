import type { DatabaseSync } from 'node:sqlite';
import { Router, type Response } from 'express';
import {
  newRecipeSchema,
  recipeParamsSchema,
  recipeQuerySchema,
  recipeSchema,
  recipeSummarySchema,
  type NewRecipe,
  type Recipe,
  type RecipeQuery,
  type RecipeSummary,
} from '../shared/recipe.ts';
import { transaction } from './database.ts';
import { deletePhoto } from './photoFiles.ts';
import { validated } from './validate.ts';

export function recipeRoutes(db: DatabaseSync, photosDir: string): Router {
  const router = Router();

  router.get(
    '/',
    validated({ query: recipeQuerySchema }, ({ query }, _req, res) => {
      res.json(listRecipes(db, query));
    }),
  );

  router.post(
    '/',
    validated({ body: newRecipeSchema }, ({ body }, _req, res) => {
      res.status(201).json(addRecipe(db, body));
    }),
  );

  router.get(
    '/:id',
    validated({ params: recipeParamsSchema }, ({ params }, _req, res) => {
      const recipe = getRecipe(db, params.id);
      if (recipe) res.json(recipe);
      else recipeNotFound(res);
    }),
  );

  router.put(
    '/:id',
    validated(
      { params: recipeParamsSchema, body: newRecipeSchema },
      ({ params, body }, _req, res) => {
        const recipe = updateRecipe(db, params.id, body);
        if (recipe) res.json(recipe);
        else recipeNotFound(res);
      },
    ),
  );

  router.delete(
    '/:id',
    validated({ params: recipeParamsSchema }, ({ params }, _req, res) => {
      if (deleteRecipe(db, photosDir, params.id)) res.status(204).end();
      else recipeNotFound(res);
    }),
  );

  return router;
}

export function recipeNotFound(res: Response): void {
  res.status(404).json({ error: 'Recipe not found' });
}

/**
 * Lists the recipes that match every search word and enough of the tags: all of
 * them for one or two tags, or at least two for more. Those with the most
 * matching tags come first, then the newest.
 */
function listRecipes(
  db: DatabaseSync,
  { search, tag }: RecipeQuery,
): RecipeSummary[] {
  return db
    .prepare(
      // instr is used because LIKE would treat % and _ as wildcards
      `SELECT recipe.id, title, servings,
         prep_minutes AS prepMinutes, cook_minutes AS cookMinutes,
         photo_filename AS photoFilename,
         (
           SELECT json_group_array(tag.name ORDER BY tag.name)
           FROM recipe_tag JOIN tag ON tag.id = recipe_tag.tag_id
           WHERE recipe_tag.recipe_id = recipe.id
         ) AS tags,
         (
           SELECT count(*)
           FROM recipe_tag JOIN tag ON tag.id = recipe_tag.tag_id
           WHERE recipe_tag.recipe_id = recipe.id
             AND tag.name IN (SELECT value FROM json_each(:tags))
         ) AS matchingTags
       FROM recipe
       WHERE matchingTags >= min(2, json_array_length(:tags))
         AND NOT EXISTS (
           -- A word that isn't found anywhere in the recipe
           SELECT 1 FROM json_each(:words) AS word
           WHERE instr(lower_unicode(recipe.title), word.value) = 0
             AND NOT EXISTS (
               SELECT 1 FROM ingredient
               WHERE ingredient.recipe_id = recipe.id
                 AND instr(lower_unicode(ingredient.name), word.value) > 0
             )
             AND NOT EXISTS (
               SELECT 1
               FROM recipe_tag JOIN tag ON tag.id = recipe_tag.tag_id
               WHERE recipe_tag.recipe_id = recipe.id
                 AND instr(tag.name, word.value) > 0
             )
         )
       ORDER BY matchingTags DESC, recipe.id DESC`,
    )
    .all({ words: JSON.stringify(search), tags: JSON.stringify(tag) })
    .map((row) => {
      const tags: unknown = JSON.parse(String(row.tags));
      return recipeSummarySchema.parse({ ...row, tags });
    });
}

/** Finds a whole recipe, or null if it's missing. */
function getRecipe(db: DatabaseSync, id: number): Recipe | null {
  const recipe = db
    .prepare(
      `SELECT id, title, servings,
         prep_minutes AS prepMinutes, cook_minutes AS cookMinutes,
         photo_filename AS photoFilename
       FROM recipe
       WHERE id = ?`,
    )
    .get(id);
  if (!recipe) return null;

  const ingredients = db
    .prepare(
      `SELECT original_text AS originalText, quantity, unit, name
       FROM ingredient
       WHERE recipe_id = ?
       ORDER BY position`,
    )
    .all(id);
  const steps = db
    .prepare('SELECT text FROM step WHERE recipe_id = ? ORDER BY position')
    .all(id)
    .map((row) => row.text);
  const tags = db
    .prepare(
      `SELECT tag.name
       FROM recipe_tag JOIN tag ON tag.id = recipe_tag.tag_id
       WHERE recipe_tag.recipe_id = ?
       ORDER BY tag.name`,
    )
    .all(id)
    .map((row) => row.name);

  return recipeSchema.parse({ ...recipe, ingredients, steps, tags });
}

function addRecipe(db: DatabaseSync, recipe: NewRecipe): RecipeSummary {
  const { title, servings, prepMinutes, cookMinutes } = recipe;

  return transaction(db, () => {
    const now = new Date().toISOString();
    const { lastInsertRowid } = db
      .prepare(
        `INSERT INTO recipe
           (title, servings, prep_minutes, cook_minutes, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .run(title, servings, prepMinutes, cookMinutes, now, now);
    const id = Number(lastInsertRowid);
    insertLines(db, id, recipe);
    insertTags(db, id, recipe.tags);

    const tags = recipe.tags.toSorted();
    return {
      id,
      title,
      servings,
      prepMinutes,
      cookMinutes,
      photoFilename: null,
      tags,
    };
  });
}

/** Replaces everything in a recipe except its photo. Returns null if it's missing. */
function updateRecipe(
  db: DatabaseSync,
  id: number,
  recipe: NewRecipe,
): RecipeSummary | null {
  const { title, servings, prepMinutes, cookMinutes } = recipe;

  return transaction(db, () => {
    const row = db
      .prepare(
        `UPDATE recipe
         SET title = ?, servings = ?, prep_minutes = ?, cook_minutes = ?,
           updated_at = ?
         WHERE id = ?
         RETURNING photo_filename AS photoFilename`,
      )
      .get(
        title,
        servings,
        prepMinutes,
        cookMinutes,
        new Date().toISOString(),
        id,
      );
    if (!row) return null;

    db.prepare('DELETE FROM ingredient WHERE recipe_id = ?').run(id);
    db.prepare('DELETE FROM step WHERE recipe_id = ?').run(id);
    db.prepare('DELETE FROM recipe_tag WHERE recipe_id = ?').run(id);
    insertLines(db, id, recipe);
    insertTags(db, id, recipe.tags);

    const tags = recipe.tags.toSorted();
    return recipeSummarySchema.parse({ id, ...recipe, ...row, tags });
  });
}

/** Deletes a recipe permanently. Returns false if it's missing. */
function deleteRecipe(
  db: DatabaseSync,
  photosDir: string,
  id: number,
): boolean {
  // The database deletes its ingredients, steps and links to tags too
  const row = db
    .prepare('DELETE FROM recipe WHERE id = ? RETURNING photo_filename')
    .get(id);
  if (!row) return false;

  if (typeof row.photo_filename === 'string') {
    deletePhoto(photosDir, row.photo_filename);
  }
  return true;
}

/** Saves the ingredients and steps of a recipe that has none yet. */
function insertLines(
  db: DatabaseSync,
  id: number,
  { ingredients, steps }: NewRecipe,
): void {
  const insertIngredient = db.prepare(
    `INSERT INTO ingredient
       (recipe_id, position, original_text, quantity, unit, name)
     VALUES (?, ?, ?, ?, ?, ?)`,
  );
  // Saved as sent, not parsed again, which could undo the user's corrections
  for (const [position, ingredient] of ingredients.entries()) {
    const { originalText, quantity, unit, name } = ingredient;
    insertIngredient.run(id, position, originalText, quantity, unit, name);
  }

  const insertStep = db.prepare(
    'INSERT INTO step (recipe_id, position, text) VALUES (?, ?, ?)',
  );
  for (const [position, text] of steps.entries()) {
    insertStep.run(id, position, text);
  }
}

/** Tags a recipe that has no tags yet, creating any tags that are new. */
function insertTags(db: DatabaseSync, id: number, tags: string[]): void {
  const insertTag = db.prepare(
    'INSERT INTO tag (name) VALUES (?) ON CONFLICT (name) DO NOTHING',
  );
  const linkTag = db.prepare(
    `INSERT INTO recipe_tag (recipe_id, tag_id)
     SELECT ?, id FROM tag WHERE name = ?`,
  );
  for (const tag of tags) {
    insertTag.run(tag);
    linkTag.run(id, tag);
  }
}
