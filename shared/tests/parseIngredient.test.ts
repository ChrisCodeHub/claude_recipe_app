import { describe, expect, it } from 'vitest';
import { parseIngredient, suggestUnit } from '../parseIngredient.ts';
import type { Unit } from '../recipe.ts';

const SPELLINGS: [Unit, string][] = [
  ['g', 'g gm gms gram grams gramme grammes'],
  ['kg', 'kg kgs kilo kilos kilogram kilograms kilogramme kilogrammes'],
  ['ml', 'ml mls millilitre millilitres milliliter milliliters'],
  ['l', 'l litre litres liter liters'],
  ['tsp', 'tsp tsps teaspoon teaspoons'],
  ['tbsp', 'tbsp tbsps tbs tablespoon tablespoons'],
];

const UNSUPPORTED =
  'cup cups oz ounce ounces lb lbs pound pounds pint pints pt pts floz';

describe('parseIngredient', () => {
  it.each<[string, number, Unit | null, string]>([
    ['200 g plain flour', 200, 'g', 'plain flour'],
    ['200g flour', 200, 'g', 'flour'],
    ['100ml milk', 100, 'ml', 'milk'],
    ['2 Tablespoons of sugar', 2, 'tbsp', 'sugar'],
    ['200g of flour', 200, 'g', 'flour'],
    ['1 tsp. vanilla', 1, 'tsp', 'vanilla'],
    ['1.5 l stock', 1.5, 'l', 'stock'],
    ['1/3 tsp salt', 0.333, 'tsp', 'salt'],
    ['  ½ tsp  salt ', 0.5, 'tsp', 'salt'],
    ['½tsp salt', 0.5, 'tsp', 'salt'],
    ['200 g (7 oz) flour', 200, 'g', '(7 oz) flour'],
    ['1 tbsp offal', 1, 'tbsp', 'offal'],
    ['2 g orange zest', 2, 'g', 'orange zest'],
  ])('finds the unit in %j', (line, quantity, unit, name) => {
    expect(parseIngredient(line)).toEqual({
      originalText: line,
      quantity,
      unit,
      name,
    });
  });

  it.each<[string, number, string]>([
    ['2 eggs', 2, 'eggs'],
    ['2 cloves garlic', 2, 'cloves garlic'],
    ['2 garlic cloves', 2, 'garlic cloves'],
    ['1 400g tin tomatoes', 1, '400g tin tomatoes'],
    ['2 x 400g tins tomatoes', 2, 'x 400g tins tomatoes'],
    ['1 T sugar', 1, 'T sugar'],
    ['2 tbps sugar', 2, 'tbps sugar'],
    ['2tbps sugar', 2, 'tbps sugar'],
    // Words that only start like a unit, an unsupported unit or a range
    ['3 green apples', 3, 'green apples'],
    ['6 cupcakes', 6, 'cupcakes'],
    ['2 oranges', 2, 'oranges'],
    ['2 tomatoes', 2, 'tomatoes'],
  ])('reads %j as a count', (line, quantity, name) => {
    expect(parseIngredient(line)).toEqual({
      originalText: line,
      quantity,
      unit: null,
      name,
    });
  });

  it.each([
    ['no leading number', 'salt to taste'],
    ['no leading number', 'two eggs'],
    ['no leading number', 'salt, 2 tsp'],
    ['a range', '2-3 carrots'],
    ['a range', '2–3 carrots'],
    ['a range', '2 - 3 carrots'],
    ['a range', '2 to 3 carrots'],
    ['a range', '2 or 3 carrots'],
    ['a range', '½-1 tsp salt'],
    ['a range', '1-1½ tsp salt'],
    ['a range', '200g-300g flour'],
    ['a range', '200 g - 300 g flour'],
    ['a range', '1 tsp to 2 tsp salt'],
    ['an unsupported unit', '2 cups flour'],
    ['an unsupported unit', '2cups flour'],
    ['an unsupported unit', '1½ Cups flour'],
    ['an unsupported unit', '8 fl oz milk'],
    ['an unsupported unit', '8 fl. oz milk'],
    ['an unsupported unit', '8 fluid ounces milk'],
    ['an unsupported unit', '1 lb beef'],
    ['two measures', '200g/7oz flour'],
    ['two measures', '200 g / 7 oz flour'],
    ['no name', '500'],
    ['no name', '200 g'],
    ['no name', '200 g of'],
    ['an invalid quantity', '0 eggs'],
    ['an invalid quantity', '-1 egg'],
    ['an invalid quantity', '1/0 tsp salt'],
    ['an invalid quantity', '0/0 tsp salt'],
    ['an invalid quantity', '1.5.2 g salt'],
    ['an invalid quantity', '1/9999 tsp salt'],
    ['an invalid quantity', `${'9'.repeat(400)} eggs`],
    ['a comma in the number', '1,5 l water'],
    ['a comma in the number', '1,000 g flour'],
    ['a space in the thousands', '1 000 g flour'],
    ['a space in the thousands', '1 000g flour'],
    ['a space in the thousands', '1 500 g flour'],
    ['a space in the thousands', '1 000 000 g flour'],
    ['text touching the number', '7up'],
    ['text touching the number', '2eggs'],
    ['text touching the number', '200gflour'],
    ['text touching the number', '5% vinegar'],
    ['text touching the unit', '200 g, sifted flour'],
  ])('leaves a line with %s whole: %j', (_reason, text) => {
    const line = `  ${text} `;
    expect(parseIngredient(line)).toEqual({
      originalText: line,
      quantity: null,
      unit: null,
      name: text,
    });
  });

  it.each(
    SPELLINGS.flatMap(([unit, words]) =>
      words.split(' ').map((word) => [word, unit] as const),
    ),
  )('recognises %s as %s, in any case', (word, unit) => {
    for (const spelling of [word, word.toUpperCase(), `${word}.`]) {
      expect(parseIngredient(`2 ${spelling} food`)).toMatchObject({
        quantity: 2,
        unit,
        name: 'food',
      });
    }
  });

  it.each(UNSUPPORTED.split(' '))('does not convert %s', (word) => {
    for (const spelling of [word, word.toUpperCase(), `${word}.`]) {
      const line = `2 ${spelling} food`;
      expect(parseIngredient(line)).toMatchObject({
        quantity: null,
        unit: null,
        name: line,
      });
    }
  });

  it.each([
    ['2', 2],
    ['1.5', 1.5],
    ['.5', 0.5],
    ['1/2', 0.5],
    ['1⁄2', 0.5],
    ['1 / 2', 0.5],
    ['3/2', 1.5],
    ['1 1/2', 1.5],
    ['1 ½', 1.5],
    ['1½', 1.5],
    ['12½', 12.5],
    ['2 2/3', 2.667],
    ['½', 0.5],
    ['⅓', 0.333],
    ['⅔', 0.667],
    ['¼', 0.25],
    ['¾', 0.75],
    ['⅕', 0.2],
    ['⅖', 0.4],
    ['⅗', 0.6],
    ['⅘', 0.8],
    ['⅙', 0.167],
    ['⅚', 0.833],
    ['⅛', 0.125],
    ['⅜', 0.375],
    ['⅝', 0.625],
    ['⅞', 0.875],
  ])('reads the number %s as %d', (number, quantity) => {
    expect(parseIngredient(`${number} tsp salt`)).toMatchObject({
      quantity,
      unit: 'tsp',
      name: 'salt',
    });
  });
});

describe('suggestUnit', () => {
  it.each<[string, string, Unit]>([
    ['swapped letters', 'tbps', 'tbsp'],
    ['swapped letters', 'tps', 'tsp'],
    ['swapped letters', 'tsbp', 'tbsp'],
    ['a missing letter', 'tbp', 'tbsp'],
    ['a missing letter', 'tablespon', 'tbsp'],
    ['an extra letter', 'teaspooon', 'tsp'],
    ['a changed letter', 'grans', 'g'],
    ['a capital and a full stop', 'Tbps.', 'tbsp'],
  ])('sees past %s in %s', (_problem, typo, unit) => {
    expect(suggestUnit(`${typo} brown sugar`)).toEqual({
      unit,
      name: 'brown sugar',
    });
  });

  it('drops "of" after the typo', () => {
    expect(suggestUnit('tbps of sugar')).toEqual({
      unit: 'tbsp',
      name: 'sugar',
    });
  });

  it.each([
    'eggs',
    'cloves garlic',
    'large eggs',
    'tins tomatoes',
    'tea bags',
    'T sugar',
    'x 400g tins',
    // Two edits away
    'taplespon sugar',
    // Nothing would be left for the name
    'tbps',
    'tbps of',
    '',
  ])('suggests nothing for %j', (name) => {
    expect(suggestUnit(name)).toBeNull();
  });
});
