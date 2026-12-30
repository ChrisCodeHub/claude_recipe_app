import { expect, test } from 'vitest';
import { mostUsedTags } from '../mostUsedTags.ts';

const beef = { name: 'beef', count: 4 };
const quick = { name: 'quick', count: 7 };
const soup = { name: 'soup', count: 4 };
const vegan = { name: 'vegan', count: 11 };

test('puts the most used first, and ties in alphabetical order', () => {
  const tags = [beef, quick, soup, vegan];

  expect(mostUsedTags(tags, 4)).toEqual([vegan, quick, beef, soup]);
  // The list it was given isn't changed
  expect(tags).toEqual([beef, quick, soup, vegan]);
});

test('keeps to the limit, or returns them all if there are fewer', () => {
  expect(mostUsedTags([beef, quick, soup, vegan], 3)).toEqual([
    vegan,
    quick,
    beef,
  ]);
  expect(mostUsedTags([beef], 3)).toEqual([beef]);
  expect(mostUsedTags([], 3)).toEqual([]);
});
