import { describe, expect, it } from 'vitest';
import {
  fromSaved,
  reviewIngredients,
  toIngredient,
  type Draft,
} from '../reviewIngredients.ts';

// Unlike anything the parser would return, as if the user had corrected them
const salt: Draft = {
  originalText: ' ½ tsp sea salt',
  quantity: '0.75',
  unit: 'tbsp',
  name: 'salt',
};
const carrots: Draft = {
  originalText: '2-3 carrots',
  quantity: '3',
  unit: '',
  name: 'carrots',
};

describe('reviewIngredients', () => {
  it('parses new lines', () => {
    expect(reviewIngredients(['200g flour', 'salt to taste'], [])).toEqual([
      { originalText: '200g flour', quantity: '200', unit: 'g', name: 'flour' },
      {
        originalText: 'salt to taste',
        quantity: '',
        unit: '',
        name: 'salt to taste',
      },
    ]);
  });

  it('keeps corrections to unchanged lines, even if they have moved', () => {
    const lines = [carrots.originalText, '2 eggs', salt.originalText];

    expect(reviewIngredients(lines, [salt, carrots])).toEqual([
      carrots,
      { originalText: '2 eggs', quantity: '2', unit: '', name: 'eggs' },
      salt,
    ]);
  });

  it('keeps a correction that is not valid yet', () => {
    const draft = { ...salt, quantity: 'some' };

    expect(reviewIngredients([salt.originalText], [draft])).toEqual([draft]);
  });

  it('parses a line again if anything in it changed, even spacing', () => {
    expect(reviewIngredients(['½ tsp sea salt'], [salt])).toEqual([
      {
        originalText: '½ tsp sea salt',
        quantity: '0.5',
        unit: 'tsp',
        name: 'sea salt',
      },
    ]);
  });

  it('pairs repeated lines in order, and parses any extra ones', () => {
    const line = '1 tsp salt';
    const first: Draft = { ...salt, originalText: line, name: 'for the dough' };
    const second: Draft = { ...first, name: 'for the topping' };

    expect(
      reviewIngredients([line, line, line], [first, second]).map(
        ({ name }) => name,
      ),
    ).toEqual(['for the dough', 'for the topping', 'salt']);
  });
});

describe('fromSaved', () => {
  it('parses a line that was saved before the parser existed', () => {
    expect(
      fromSaved({
        originalText: ' 100ml milk ',
        quantity: null,
        unit: null,
        name: '100ml milk',
      }),
    ).toEqual({
      originalText: ' 100ml milk ',
      quantity: '100',
      unit: 'ml',
      name: 'milk',
    });
  });

  it.each([
    ['every value', { quantity: 0.75, unit: 'tbsp', name: 'salt' }],
    ['only the name', { quantity: null, unit: null, name: 'salt' }],
    ['only the quantity', { quantity: 3, unit: null, name: '1 tsp salt' }],
  ] as const)('keeps a correction to %s', (_what, values) => {
    const saved = { originalText: '1 tsp salt', ...values };

    expect(toIngredient(fromSaved(saved))).toEqual(saved);
  });
});

describe('toIngredient', () => {
  it.each([
    ['', null],
    [' ', null],
    ['1/2', 0.5],
    [' 1½ ', 1.5],
    ['0.333', 0.333],
    ['0', NaN],
    ['some', NaN],
    ['2 eggs', NaN],
    ['2-3', NaN],
  ])('reads the quantity %j as %s', (quantity, expected) => {
    expect(toIngredient({ ...carrots, quantity }).quantity).toBe(expected);
  });
});
