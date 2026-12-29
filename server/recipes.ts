import type { DatabaseSync } from 'node:sqlite';
import { Router, type Response } from 'express';
import {
  newRecipeSchema,
  recipeParamsSchema,
  recipeSchema,
  recipeSummarySchema,
  type NewRecipe,
  type Recipe,
  type RecipeSummary,
} from '../shared/recipe.ts';
import { transaction } from './database.ts';
import { validated } from './validate.ts';

export function recipeRoutes(db: DatabaseSync): Router {
  const router = Router();

  router.get('/', (_req, res) => {
    res.json(listRecipes(db));
  });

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
      else notFound(res);
    }),
  );

  router.put(
    '/:id',
    validated(
      { params: recipeParamsSchema, body: newRecipeSchema },
      ({ params, body }, _req, res) => {
        const recipe = updateRecipe(db, params.id, body);
        if (recipe) res.json(recipe);
        else notFound(res);
      },
    ),
  );

  router.delete(
    '/:id',
    validated({ params: recipeParamsSchema }, ({ params }, _req, res) => {
      if (deleteRecipe(db, params.id)) res.status(204).end();
      else notFound(res);
    }),
  );

  return router;
}

function notFound(res: Response): void {
  res.status(404).json({ error: 'Recipe not found' });
}

/** Lists every recipe, newest first. */
function listRecipes(db: DatabaseSync): RecipeSummary[] {
  return db
    .prepare(
      `SELECT id, title, servings,
         prep_minutes AS prepMinutes, cook_minutes AS cookMinutes
       FROM recipe
       ORDER BY id DESC`,
    )
    .all()
    .map((row) => recipeSummarySchema.parse(row));
}

/** Finds a whole recipe, or null if it's missing. */
function getRecipe(db: DatabaseSync, id: number): Recipe | null {
  const recipe = db
    .prepare(
      `SELECT id, title, servings,
         prep_minutes AS prepMinutes, cook_minutes AS cookMinutes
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

    return { id, title, servings, prepMinutes, cookMinutes };
  });
}

/** Replaces everything in a recipe. Returns null if it's missing. */
function updateRecipe(
  db: DatabaseSync,
  id: number,
  recipe: NewRecipe,
): RecipeSummary | null {
  const { title, servings, prepMinutes, cookMinutes } = recipe;

  return transaction(db, () => {
    const { changes } = db
      .prepare(
        `UPDATE recipe
         SET title = ?, servings = ?, prep_minutes = ?, cook_minutes = ?,
           updated_at = ?
         WHERE id = ?`,
      )
      .run(
        title,
        servings,
        prepMinutes,
        cookMinutes,
        new Date().toISOString(),
        id,
      );
    if (changes === 0) return null;

    db.prepare('DELETE FROM ingredient WHERE recipe_id = ?').run(id);
    db.prepare('DELETE FROM step WHERE recipe_id = ?').run(id);
    db.prepare('DELETE FROM recipe_tag WHERE recipe_id = ?').run(id);
    insertLines(db, id, recipe);
    insertTags(db, id, recipe.tags);

    return { id, title, servings, prepMinutes, cookMinutes };
  });
}

/** Deletes a recipe permanently. Returns false if it's missing. */
function deleteRecipe(db: DatabaseSync, id: number): boolean {
  // The database deletes its ingredients, steps and links to tags too
  return db.prepare('DELETE FROM recipe WHERE id = ?').run(id).changes !== 0;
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
