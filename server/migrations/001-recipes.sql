CREATE TABLE recipe (
  id INTEGER PRIMARY KEY,
  title TEXT NOT NULL,
  servings INTEGER,
  prep_minutes INTEGER,
  cook_minutes INTEGER,
  -- UTC, in ISO 8601 format
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
) STRICT;

CREATE TABLE ingredient (
  id INTEGER PRIMARY KEY,
  recipe_id INTEGER NOT NULL REFERENCES recipe (id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  -- The line exactly as typed; corrections only change the columns below it
  original_text TEXT NOT NULL,
  quantity REAL,
  unit TEXT,
  name TEXT NOT NULL,
  UNIQUE (recipe_id, position)
) STRICT;

CREATE TABLE step (
  id INTEGER PRIMARY KEY,
  recipe_id INTEGER NOT NULL REFERENCES recipe (id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  text TEXT NOT NULL,
  UNIQUE (recipe_id, position)
) STRICT;
