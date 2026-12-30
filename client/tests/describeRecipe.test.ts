import { expect, test } from 'vitest';
import { describeRecipe } from '../describeRecipe.ts';

test.each([
  ['adds the times', 50, 150, 6, '3 h 20 min · serves 6'],
  ['uses preparation alone', 10, null, 2, '10 min · serves 2'],
  ['uses cooking alone', null, 45, 2, '45 min · serves 2'],
  ['leaves out missing servings', 10, null, null, '10 min'],
  ['leaves out missing times', null, null, 2, 'Serves 2'],
  ['leaves out a total of 0', 0, 0, 2, 'Serves 2'],
  ['can be empty', null, null, null, ''],
])('%s', (_name, prepMinutes, cookMinutes, servings, expected) => {
  expect(describeRecipe({ prepMinutes, cookMinutes, servings })).toBe(expected);
});
