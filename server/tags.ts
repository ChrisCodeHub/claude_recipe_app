import type { DatabaseSync } from 'node:sqlite';
import type { TagCount } from '../shared/recipe.ts';

/** Lists the tags in use, sorted, each with its number of recipes. */
export function listTags(db: DatabaseSync): TagCount[] {
  return db
    .prepare(
      `SELECT tag.name, count(*) AS count
       FROM tag JOIN recipe_tag ON recipe_tag.tag_id = tag.id
       GROUP BY tag.id
       ORDER BY tag.name`,
    )
    .all()
    .map((row) => ({ name: String(row.name), count: Number(row.count) }));
}
