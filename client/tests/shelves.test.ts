import { expect, test } from 'vitest';
import type { RecipeSummary } from '../../shared/recipe.ts';
import { chooseShelves } from '../shelves.ts';

/** Makes one recipe for each list of tags, newest first. */
function recipes(...tagLists: string[][]): RecipeSummary[] {
  return tagLists.map((tags, index) => ({
    id: tagLists.length - index,
    title: 'Soup',
    servings: null,
    prepMinutes: null,
    cookMinutes: null,
    photoFilename: null,
    tags,
  }));
}

function summarise(collection: RecipeSummary[]) {
  return chooseShelves(collection).map(({ tag, recipes }) => [
    tag,
    recipes.map(({ id }) => id),
  ]);
}

test('needs three recipes for a shelf', () => {
  expect(chooseShelves([])).toEqual([]);
  expect(summarise(recipes(['soup'], ['soup']))).toEqual([]);
  expect(summarise(recipes(['soup'], ['soup'], [], ['soup']))).toEqual([
    ['soup', [4, 3, 1]],
  ]);
});

test('shows only the four newest recipes', () => {
  const soups = recipes(...Array.from({ length: 6 }, () => ['soup']));

  expect(summarise(soups)).toEqual([['soup', [6, 5, 4, 3]]]);
});

test('uses the three most-used tags, with ties in alphabetical order', () => {
  const all = ['vegan', 'soup', 'beef', 'quick'];
  const collection = recipes(all, all, all, ['vegan']);

  expect(chooseShelves(collection).map(({ tag }) => tag)).toEqual([
    'vegan',
    'beef',
    'quick',
  ]);
});
