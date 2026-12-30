import { expect, test } from 'vitest';
import { formatMinutes } from '../formatMinutes.ts';

test.each([
  [0, '0 min'],
  [45, '45 min'],
  [59, '59 min'],
  [60, '1 h'],
  [61, '1 h 1 min'],
  [120, '2 h'],
  [1110, '18 h 30 min'],
  [1500, '25 h'],
])('writes %i minutes as %s', (minutes, expected) => {
  expect(formatMinutes(minutes)).toBe(expected);
});
