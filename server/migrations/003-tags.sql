CREATE TABLE tag (
  id INTEGER PRIMARY KEY,
  -- Lower case. Tags that no recipe uses any more are kept, but not shown.
  name TEXT NOT NULL UNIQUE
) STRICT;

CREATE TABLE recipe_tag (
  recipe_id INTEGER NOT NULL REFERENCES recipe (id) ON DELETE CASCADE,
  tag_id INTEGER NOT NULL REFERENCES tag (id) ON DELETE CASCADE,
  PRIMARY KEY (recipe_id, tag_id)
) STRICT;
