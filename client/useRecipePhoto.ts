import { useState } from 'react';
import type { Recipe } from '../shared/recipe.ts';
import { isNotFound, removePhoto, uploadPhoto } from './api.ts';
import { PhotoProblem, resizePhoto } from './resizePhoto.ts';

/** Keeps a recipe's photo. Each change is saved straight away. */
export function useRecipePhoto(recipe: Recipe) {
  const [filename, setFilename] = useState(recipe.photoFilename);
  const [busy, setBusy] = useState<'saving' | 'removing' | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  async function save(file: File) {
    setProblem(null);
    setBusy('saving');
    try {
      setFilename(await uploadPhoto(recipe.id, await resizePhoto(file)));
    } catch (error) {
      setProblem(describeProblem(error, 'saved'));
    }
    setBusy(null);
  }

  async function remove() {
    setProblem(null);
    setBusy('removing');
    try {
      await removePhoto(recipe.id);
      setFilename(null);
    } catch (error) {
      setProblem(describeProblem(error, 'removed'));
    }
    setBusy(null);
  }

  return { filename, busy, problem, save, remove };
}

export type RecipePhoto = ReturnType<typeof useRecipePhoto>;

function describeProblem(error: unknown, action: 'saved' | 'removed'): string {
  if (error instanceof PhotoProblem) return error.message;
  if (isNotFound(error)) {
    return 'This recipe no longer exists. Someone may have deleted it.';
  }
  return `The photo couldn’t be ${action}. Check that the server is running, then try again.`;
}
