import type { DatabaseSync } from 'node:sqlite';

/** Lists the tags that at least one recipe uses, sorted. */
export function listTags(db: DatabaseSync): string[] {
  return db
    .prepare(
      `SELECT name FROM tag
       WHERE id IN (SELECT tag_id FROM recipe_tag)
       ORDER BY name`,
    )
    .all()
    .map((row) => String(row.name));
}
