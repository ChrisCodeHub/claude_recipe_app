import { z } from 'zod';

const MINUTES = 'Enter a whole number, 0 or more';
const SERVINGS = 'Enter a whole number, 1 or more';

const minutes = z.int(MINUTES).nonnegative(MINUTES).nullable().default(null);

/** What the API accepts when adding a recipe. */
export const newRecipeSchema = z.object({
  title: z.string().trim().min(1, 'Enter a title'),
  servings: z.int(SERVINGS).positive(SERVINGS).nullable().default(null),
  prepMinutes: minutes,
  cookMinutes: minutes,
  // Not trimmed, because each line is kept exactly as typed
  ingredients: z
    .array(z.string().refine((line) => line.trim() !== '', 'Must not be blank'))
    .min(1, 'Enter at least one ingredient'),
  steps: z
    .array(z.string().trim().min(1, 'Must not be blank'))
    .min(1, 'Enter at least one step'),
});
export type NewRecipe = z.output<typeof newRecipeSchema>;

/** A recipe as it appears in the list. */
export const recipeSummarySchema = z.object({
  id: z.int(),
  title: z.string(),
  servings: z.int().nullable(),
  prepMinutes: z.int().nullable(),
  cookMinutes: z.int().nullable(),
});
export type RecipeSummary = z.output<typeof recipeSummarySchema>;

/** A whole recipe, with its ingredient lines exactly as typed. */
export const recipeSchema = recipeSummarySchema.extend({
  ingredients: z.array(z.string()),
  steps: z.array(z.string()),
});
export type Recipe = z.output<typeof recipeSchema>;

/** The id in a recipe's URL, which arrives as text. */
export const recipeParamsSchema = z.object({
  id: z
    .string()
    .regex(/^[1-9]\d*$/, 'Must be a whole number, 1 or more')
    .transform(Number)
    .pipe(z.int()),
});
