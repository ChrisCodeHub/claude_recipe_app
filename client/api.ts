import { z } from 'zod';
import { healthSchema } from '../shared/health.ts';
import { savedPhotoSchema } from '../shared/photo.ts';
import {
  recipeSchema,
  recipeSummarySchema,
  tagCountSchema,
  type NewRecipe,
  type Recipe,
  type RecipeSummary,
  type TagCount,
} from '../shared/recipe.ts';

/** An error response from the API, as opposed to no response at all. */
class ApiError extends Error {
  readonly status: number;

  constructor(path: string, status: number) {
    super(`${path} failed with status ${status}`);
    this.status = status;
  }
}

export function isNotFound(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404;
}

export async function checkHealth(signal: AbortSignal): Promise<void> {
  healthSchema.parse(await request('/api/health', { signal }));
}

/** What to narrow the recipe list by. Empty values list every recipe. */
export type Filter = { search: string; tags: string[] };

export async function listRecipes(
  { search, tags }: Filter,
  signal: AbortSignal,
): Promise<RecipeSummary[]> {
  const query = new URLSearchParams(tags.map((tag) => ['tag', tag]));
  if (search.trim() !== '') query.set('search', search);
  const path =
    query.size > 0 ? `/api/recipes?${query.toString()}` : '/api/recipes';
  return z.array(recipeSummarySchema).parse(await request(path, { signal }));
}

export async function getRecipe(
  id: number,
  signal: AbortSignal,
): Promise<Recipe> {
  return recipeSchema.parse(await request(`/api/recipes/${id}`, { signal }));
}

/** Lists the tags in use. */
export async function listTags(signal: AbortSignal): Promise<TagCount[]> {
  return z.array(tagCountSchema).parse(await request('/api/tags', { signal }));
}

export async function addRecipe(recipe: NewRecipe): Promise<void> {
  await send('POST', '/api/recipes', recipe);
}

export async function updateRecipe(
  id: number,
  recipe: NewRecipe,
): Promise<void> {
  await send('PUT', `/api/recipes/${id}`, recipe);
}

export async function deleteRecipe(id: number): Promise<void> {
  await request(`/api/recipes/${id}`, { method: 'DELETE' });
}

export function photoUrl(filename: string): string {
  return `/api/photos/${filename}`;
}

/** Adds or replaces a recipe's photo, and returns its new filename. */
export async function uploadPhoto(id: number, photo: Blob): Promise<string> {
  const saved = await request(`/api/recipes/${id}/photo`, {
    method: 'PUT',
    headers: { 'content-type': photo.type },
    body: photo,
  });
  return savedPhotoSchema.parse(saved).photoFilename;
}

export async function removePhoto(id: number): Promise<void> {
  await request(`/api/recipes/${id}/photo`, { method: 'DELETE' });
}

function send(method: string, path: string, body: unknown): Promise<unknown> {
  return request(path, {
    method,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

async function request(path: string, init: RequestInit): Promise<unknown> {
  const res = await fetch(path, init);
  if (!res.ok) throw new ApiError(path, res.status);
  // 204 means success with nothing to send back
  return res.status === 204 ? null : res.json();
}
