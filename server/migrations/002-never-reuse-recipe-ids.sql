-- Adds AUTOINCREMENT to recipe.id. Without it, SQLite can give a deleted
-- recipe's id to a new one, so saving an old edit would overwrite the new recipe.
--
-- SQLite can't add it to an existing table, so the table is rebuilt. Dropping
-- recipe also deletes everything that refers to it, so ingredient and step are
-- rebuilt too, and dropped first.

CREATE TABLE recipe_new (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  servings INTEGER,
  prep_minutes INTEGER,
  cook_minutes INTEGER,
  -- UTC, in ISO 8601 format
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
) STRICT;

CREATE TABLE ingredient_new (
  id INTEGER PRIMARY KEY,
  recipe_id INTEGER NOT NULL REFERENCES recipe_new (id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  -- The line exactly as typed; corrections only change the columns below it
  original_text TEXT NOT NULL,
  quantity REAL,
  unit TEXT,
  name TEXT NOT NULL,
  UNIQUE (recipe_id, position)
) STRICT;

CREATE TABLE step_new (
  id INTEGER PRIMARY KEY,
  recipe_id INTEGER NOT NULL REFERENCES recipe_new (id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  text TEXT NOT NULL,
  UNIQUE (recipe_id, position)
) STRICT;

INSERT INTO recipe_new
  (id, title, servings, prep_minutes, cook_minutes, created_at, updated_at)
SELECT id, title, servings, prep_minutes, cook_minutes, created_at, updated_at
FROM recipe;

INSERT INTO ingredient_new
  (id, recipe_id, position, original_text, quantity, unit, name)
SELECT id, recipe_id, position, original_text, quantity, unit, name
FROM ingredient;

INSERT INTO step_new (id, recipe_id, position, text)
SELECT id, recipe_id, position, text
FROM step;

DROP TABLE ingredient;
DROP TABLE step;
DROP TABLE recipe;

-- Renaming recipe_new also updates the references to it
ALTER TABLE recipe_new RENAME TO recipe;
ALTER TABLE ingredient_new RENAME TO ingredient;
ALTER TABLE step_new RENAME TO step;
