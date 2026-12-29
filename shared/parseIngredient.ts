import { UNITS, type Ingredient, type Unit } from './recipe.ts';

// T and t are left out, because they can mean tablespoon or teaspoon
const SPELLINGS: Record<Unit, string[]> = {
  g: ['g', 'gm', 'gms', 'gram', 'grams', 'gramme', 'grammes'],
  kg: [
    'kg',
    'kgs',
    'kilo',
    'kilos',
    'kilogram',
    'kilograms',
    'kilogramme',
    'kilogrammes',
  ],
  ml: ['ml', 'mls', 'millilitre', 'millilitres', 'milliliter', 'milliliters'],
  l: ['l', 'litre', 'litres', 'liter', 'liters'],
  tsp: ['tsp', 'tsps', 'teaspoon', 'teaspoons'],
  tbsp: ['tbsp', 'tbsps', 'tbs', 'tablespoon', 'tablespoons'],
};

const UNIT_BY_SPELLING = new Map<string, Unit>(
  UNITS.flatMap((unit) =>
    SPELLINGS[unit].map((spelling) => [spelling, unit] as const),
  ),
);

const UNSUPPORTED_UNIT =
  /^(?:cups?|oz|ounces?|lbs?|pounds?|pints?|pts?|fl(?:uid)?\.?\s*(?:oz|ounces?))(?!\p{L})/iu;

const FRACTIONS: Record<string, number> = {
  '½': 1 / 2,
  '⅓': 1 / 3,
  '⅔': 2 / 3,
  '¼': 1 / 4,
  '¾': 3 / 4,
  '⅕': 1 / 5,
  '⅖': 2 / 5,
  '⅗': 3 / 5,
  '⅘': 4 / 5,
  '⅙': 1 / 6,
  '⅚': 5 / 6,
  '⅛': 1 / 8,
  '⅜': 3 / 8,
  '⅝': 5 / 8,
  '⅞': 7 / 8,
};
const FRACTION = `[${Object.keys(FRACTIONS).join('')}]`;

// A fraction, with or without a whole number before it, or else a decimal.
// The second slash is the one that some devices type in fractions.
const NUMBER = new RegExp(
  `^(?:(?:(?<whole>\\d+)\\s+)?(?<top>\\d+)\\s*[/⁄]\\s*(?<bottom>\\d+)` +
    `|(?:(?<wholeBefore>\\d+)\\s*)?(?<fraction>${FRACTION})` +
    `|(?<decimal>\\d+(?:\\.\\d+)?|\\.\\d+))`,
);

const REST_OF_RANGE = new RegExp(
  `^\\s*(?:[-–—]|to|or)\\s*(?:\\.?\\d|${FRACTION})`,
  'i',
);

// Such as the "000" in "1 000 g flour", or the "500" in "1 500 g flour".
// Not the "400g" in "1 400g tin tomatoes", which describes the tin.
const REST_OF_THOUSANDS = /^\s+(?:0\d\d|\d{3}(?!\S))/;

/**
 * Splits a line such as "200 g plain flour" into quantity, unit and name.
 * If any part is in doubt, the whole line becomes the name.
 */
export function parseIngredient(line: string): Ingredient {
  const text = line.trim();
  const unparsed = {
    originalText: line,
    quantity: null,
    unit: null,
    name: text,
  };

  const number = readNumber(text);
  if (
    !number ||
    REST_OF_RANGE.test(number.rest) ||
    REST_OF_THOUSANDS.test(number.rest)
  ) {
    return unparsed;
  }

  const { quantity } = number;
  const rest = number.rest.trimStart();
  if (rest === '' || UNSUPPORTED_UNIT.test(rest)) return unparsed;

  const [word = '', letters = ''] = /^(\p{L}+)\.?/u.exec(rest) ?? [];
  const unit = UNIT_BY_SPELLING.get(letters.toLowerCase());
  if (unit) {
    const afterUnit = rest.slice(word.length);
    const name = dropOf(afterUnit.trim());
    // Such as "200 g", "200g/7oz flour" or "200 g - 300 g flour"
    if (
      name === '' ||
      !/^\s+[^/]/.test(afterUnit) ||
      REST_OF_RANGE.test(afterUnit)
    ) {
      return unparsed;
    }
    return { originalText: line, quantity, unit, name };
  }

  // Only a unit, or a likely typo of one, can touch the number
  const touching = rest === number.rest;
  if (touching && !suggestUnit(rest)) return unparsed;
  return { originalText: line, quantity, unit: null, name: rest };
}

/**
 * Checks whether a name starts with a likely typo of a unit, such as
 * "tbps sugar". Returns the unit and the name without the typo, or null.
 */
export function suggestUnit(name: string): { unit: Unit; name: string } | null {
  const [start = '', letters = ''] = /^(\p{L}+)\.?\s+/u.exec(name) ?? [];
  const typo = letters.toLowerCase();
  const rest = dropOf(name.slice(start.length).trim());
  // Short words are too easily one letter away from a unit
  if (typo.length < 3 || rest === '') return null;

  let best: { unit: Unit; rank: number } | null = null;
  for (const [spelling, unit] of UNIT_BY_SPELLING) {
    if (spelling.length < 3) continue;
    const rank = rankTypo(typo, spelling);
    if (rank !== null && (!best || rank < best.rank)) best = { unit, rank };
  }
  return best && { unit: best.unit, name: rest };
}

/** Reads a quantity typed on its own, such as "1 1/2", or null if invalid. */
export function parseQuantity(text: string): number | null {
  const number = readNumber(text.trim());
  return number?.rest === '' ? number.quantity : null;
}

/** Reads the number at the start of the text, if it's a usable quantity. */
function readNumber(text: string): { quantity: number; rest: string } | null {
  const match = NUMBER.exec(text);
  if (!match?.groups) return null;

  const { whole, top, bottom, wholeBefore, fraction, decimal } = match.groups;
  let value: number;
  if (decimal) value = Number(decimal);
  else if (fraction) value = Number(wholeBefore ?? 0) + FRACTIONS[fraction]!;
  else value = Number(whole ?? 0) + Number(top) / Number(bottom);

  const quantity = Math.round(value * 1000) / 1000;
  // Dividing by zero gives Infinity or NaN
  if (!Number.isFinite(quantity) || quantity <= 0) return null;
  return { quantity, rest: text.slice(match[0].length) };
}

function dropOf(name: string): string {
  return name.replace(/^of(?:\s+|$)/i, '');
}

/**
 * Ranks how likely a word is to be a typo of a spelling, with 0 the likeliest.
 * Returns null unless they are exactly one edit apart.
 */
function rankTypo(word: string, spelling: string): number | null {
  // Remove what they share at each end, leaving only the difference
  let start = 0;
  while (start < word.length && word[start] === spelling[start]) start += 1;
  let a = word.slice(start);
  let b = spelling.slice(start);
  while (a !== '' && a.at(-1) === b.at(-1)) {
    a = a.slice(0, -1);
    b = b.slice(0, -1);
  }

  const swapped = a.length === 2 && b === `${a[1]}${a[0]}`;
  if (swapped) return 0;
  if (a.length + b.length === 1) return 1; // A missing or extra letter
  if (a.length === 1 && b.length === 1) return 2; // A changed letter
  return null;
}
