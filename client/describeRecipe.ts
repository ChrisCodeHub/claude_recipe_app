import type { RecipeSummary } from '../shared/recipe.ts';
import { formatMinutes } from './formatMinutes.ts';

type Details = Pick<RecipeSummary, 'servings' | 'prepMinutes' | 'cookMinutes'>;

/** Summarises the total time and servings, such as "35 min · serves 2". */
export function describeRecipe({
  servings,
  prepMinutes,
  cookMinutes,
}: Details): string {
  const total = (prepMinutes ?? 0) + (cookMinutes ?? 0);
  if (total === 0) return servings === null ? '' : `Serves ${servings}`;
  const time = formatMinutes(total);
  return servings === null ? time : `${time} · serves ${servings}`;
}
