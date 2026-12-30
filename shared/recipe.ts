import { z } from 'zod';

const MINUTES = 'Enter a whole number, 0 or more';
const SERVINGS = 'Enter a whole number, 1 or more';

const minutes = z.int(MINUTES).nonnegative(MINUTES).nullable().default(null);

export const UNITS = ['g', 'kg', 'ml', 'l', 'tsp', 'tbsp'] as const;
export type Unit = (typeof UNITS)[number];

const QUANTITY = 'Enter a number above 0';

/**
 * An ingredient line, with the values parsed from it or corrected by the user.
 * An unparsed line has no quantity or unit, and its whole text as the name.
 */
export const ingredientSchema = z
  .object({
    // Not trimmed, because each line is kept exactly as typed
    originalText: z
      .string()
      .refine((line) => line.trim() !== '', 'Must not be blank'),
    quantity: z.number(QUANTITY).positive(QUANTITY).nullable(),
    // Null for counts, such as "2 eggs"
    unit: z.enum(UNITS, 'Choose a unit from the list').nullable(),
    name: z.string().trim().min(1, 'Enter a name'),
  })
  .refine(({ quantity, unit }) => unit === null || quantity !== null, {
    path: ['quantity'],
    error: 'Enter a quantity, or remove the unit',
  });
export type Ingredient = z.output<typeof ingredientSchema>;

const tagSchema = z.string().trim().min(1, 'Must not be blank').toLowerCase();

export const tagsSchema = z
  .array(tagSchema)
  .transform((tags) => [...new Set(tags)]);

/** What the API accepts when adding or replacing a recipe. */
export const newRecipeSchema = z.object({
  title: z.string().trim().min(1, 'Enter a title'),
  servings: z.int(SERVINGS).positive(SERVINGS).nullable().default(null),
  prepMinutes: minutes,
  cookMinutes: minutes,
  ingredients: z
    .array(ingredientSchema)
    .min(1, 'Enter at least one ingredient'),
  steps: z
    .array(z.string().trim().min(1, 'Must not be blank'))
    .min(1, 'Enter at least one step'),
  // Required, so that a page from before tags existed can't silently remove them
  tags: tagsSchema,
});
export type NewRecipe = z.output<typeof newRecipeSchema>;

/** A recipe as it appears in the list. */
export const recipeSummarySchema = z.object({
  id: z.int(),
  title: z.string(),
  servings: z.int().nullable(),
  prepMinutes: z.int().nullable(),
  cookMinutes: z.int().nullable(),
  photoFilename: z.string().nullable(),
  // Sorted
  tags: z.array(z.string()),
});
export type RecipeSummary = z.output<typeof recipeSummarySchema>;

/** A whole recipe, with its ingredients and steps in order. */
export const recipeSchema = recipeSummarySchema.extend({
  ingredients: z.array(ingredientSchema),
  steps: z.array(z.string()),
});
export type Recipe = z.output<typeof recipeSchema>;

/** A tag in use, with the number of recipes that have it. */
export const tagCountSchema = z.object({
  name: z.string(),
  count: z.int().positive(),
});
export type TagCount = z.output<typeof tagCountSchema>;

/** The search and tag filter in the list's URL, such as ?search=leek&tag=soup. */
export const recipeQuerySchema = z.object({
  // Becomes a list of words, in lower case
  search: z
    .string()
    .default('')
    .transform((text) => text.toLowerCase().split(/\s+/).filter(Boolean)),
  // One tag arrives as text, and several as an array
  tag: z
    .union([z.string().transform((tag) => [tag]), z.array(z.string())])
    .default([])
    .pipe(tagsSchema),
});
export type RecipeQuery = z.output<typeof recipeQuerySchema>;

/** The id in a recipe's URL, which arrives as text. */
export const recipeParamsSchema = z.object({
  id: z
    .string()
    .regex(/^[1-9]\d*$/, 'Must be a whole number, 1 or more')
    .transform(Number)
    .pipe(z.int()),
});
