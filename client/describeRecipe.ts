import type { RecipeSummary } from '../shared/recipe.ts';

/** Summarises the optional details, such as "Serves 4 · Prep 10 min". */
export function describeRecipe({
  servings,
  prepMinutes,
  cookMinutes,
}: RecipeSummary): string {
  const details: string[] = [];
  if (servings !== null) details.push(`Serves ${servings}`);
  if (prepMinutes !== null) details.push(`Prep ${prepMinutes} min`);
  if (cookMinutes !== null) details.push(`Cook ${cookMinutes} min`);
  return details.join(' · ');
}
