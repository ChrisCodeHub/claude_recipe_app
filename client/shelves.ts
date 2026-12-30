import type { RecipeSummary, TagCount } from '../shared/recipe.ts';
import { mostUsedTags } from './mostUsedTags.ts';

const MAX_SHELVES = 3;
const MIN_RECIPES = 3;
const RECIPES_SHOWN = 4;

export type Shelf = { tag: string; recipes: RecipeSummary[] };

/**
 * Picks the most-used tags that have enough recipes, each with its newest ones.
 * Expects the whole collection, newest first.
 */
export function chooseShelves(recipes: RecipeSummary[]): Shelf[] {
  const byTag = new Map<string, RecipeSummary[]>();
  for (const recipe of recipes) {
    for (const tag of recipe.tags) {
      byTag.set(tag, [...(byTag.get(tag) ?? []), recipe]);
    }
  }

  // In alphabetical order, which decides between tags with the same count
  const counts: TagCount[] = [...byTag.keys()]
    .toSorted()
    .map((name) => ({ name, count: byTag.get(name)?.length ?? 0 }))
    .filter(({ count }) => count >= MIN_RECIPES);
  return mostUsedTags(counts, MAX_SHELVES).map(({ name }) => ({
    tag: name,
    recipes: (byTag.get(name) ?? []).slice(0, RECIPES_SHOWN),
  }));
}
