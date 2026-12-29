import { parseIngredient, parseQuantity } from '../shared/parseIngredient.ts';
import type { Ingredient, Unit } from '../shared/recipe.ts';

/** An ingredient being reviewed, with its values as they appear in the form. */
export type Draft = {
  originalText: string;
  quantity: string;
  unit: Unit | '';
  name: string;
};

/**
 * Prepares each line for review. A line keeps the values of a previous draft
 * with exactly the same text, wherever it has moved to. Others are parsed.
 */
export function reviewIngredients(lines: string[], previous: Draft[]): Draft[] {
  const unused = [...previous];
  return lines.map((line) => {
    // Each draft is used once, so repeated lines are paired in order
    const index = unused.findIndex((draft) => draft.originalText === line);
    const [match] = index === -1 ? [] : unused.splice(index, 1);
    return match ?? toDraft(parseIngredient(line));
  });
}

/**
 * Prepares a saved ingredient for review. One that looks unparsed is parsed,
 * because recipes saved before the parser existed have only unparsed lines.
 */
export function fromSaved(ingredient: Ingredient): Draft {
  const { originalText, quantity, unit, name } = ingredient;
  const unparsed =
    quantity === null && unit === null && name === originalText.trim();
  return toDraft(unparsed ? parseIngredient(originalText) : ingredient);
}

/** A quantity that isn't valid becomes NaN, which the schema rejects. */
export function toIngredient(draft: Draft): Ingredient {
  const quantity = draft.quantity.trim();
  return {
    ...draft,
    quantity: quantity === '' ? null : (parseQuantity(quantity) ?? NaN),
    unit: draft.unit || null,
  };
}

function toDraft({ originalText, quantity, unit, name }: Ingredient): Draft {
  return {
    originalText,
    quantity: String(quantity ?? ''),
    unit: unit ?? '',
    name,
  };
}
