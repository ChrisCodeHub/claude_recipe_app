import type { TagCount } from '../shared/recipe.ts';

/**
 * Picks the tags with the most recipes, most first. Tags with the same number
 * stay in the order given, which is alphabetical when they come from the API.
 */
export function mostUsedTags(tags: TagCount[], limit: number): TagCount[] {
  return tags.toSorted((a, b) => b.count - a.count).slice(0, limit);
}
