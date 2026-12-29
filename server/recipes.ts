import type { DatabaseSync } from 'node:sqlite';
import { Router } from 'express';
import {
  newRecipeSchema,
  recipeSummarySchema,
  type NewRecipe,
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

  return router;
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

    // Not parsed yet, so the whole line is the name, with no quantity or unit
    const insertIngredient = db.prepare(
      `INSERT INTO ingredient (recipe_id, position, original_text, name)
       VALUES (?, ?, ?, ?)`,
    );
    for (const [position, line] of recipe.ingredients.entries()) {
      insertIngredient.run(id, position, line, line.trim());
    }

    const insertStep = db.prepare(
      'INSERT INTO step (recipe_id, position, text) VALUES (?, ?, ?)',
    );
    for (const [position, text] of recipe.steps.entries()) {
      insertStep.run(id, position, text);
    }

    return { id, title, servings, prepMinutes, cookMinutes };
  });
}
