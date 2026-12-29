import { z } from 'zod';
import { healthSchema } from '../shared/health.ts';
import {
  recipeSummarySchema,
  type NewRecipe,
  type RecipeSummary,
} from '../shared/recipe.ts';

export async function checkHealth(signal: AbortSignal): Promise<void> {
  healthSchema.parse(await request('/api/health', { signal }));
}

export async function listRecipes(
  signal: AbortSignal,
): Promise<RecipeSummary[]> {
  return z
    .array(recipeSummarySchema)
    .parse(await request('/api/recipes', { signal }));
}

export async function addRecipe(recipe: NewRecipe): Promise<void> {
  await request('/api/recipes', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(recipe),
  });
}

async function request(path: string, init: RequestInit): Promise<unknown> {
  const res = await fetch(path, init);
  if (!res.ok) throw new Error(`${path} failed with status ${res.status}`);
  return res.json();
}
