import { Button, Stack, TextField, Typography } from '@mui/material';
import { useState, type ChangeEvent, type SubmitEvent } from 'react';
import { z } from 'zod';
import { parseIngredient } from '../shared/parseIngredient.ts';
import {
  newRecipeSchema,
  type NewRecipe,
  type Recipe,
} from '../shared/recipe.ts';
import { addRecipe, updateRecipe } from './api.ts';
import { IngredientReview } from './IngredientReview.tsx';
import { fromSaved, reviewIngredients } from './reviewIngredients.ts';
import { TagPicker, tidyTags } from './TagPicker.tsx';

// In the order they appear, so the first invalid one can be focused
const FIELDS = [
  'title',
  'servings',
  'prepMinutes',
  'cookMinutes',
  'ingredients',
  'steps',
] as const;

type Field = (typeof FIELDS)[number];
type Errors = Partial<Record<Field, string[]>>;

type Values = Record<Field, string>;

const EMPTY: Values = {
  title: '',
  servings: '',
  prepMinutes: '',
  cookMinutes: '',
  ingredients: '',
  steps: '',
};

type Props = {
  /** The recipe to edit. Leave it out to add a new one. */
  recipe?: Recipe;
  onSaved: () => void;
  onCancel: () => void;
};

export function RecipeForm({ recipe, onSaved, onCancel }: Props) {
  const [values, setValues] = useState(recipe ? toValues(recipe) : EMPTY);
  const [tags, setTags] = useState(recipe?.tags ?? []);
  const [tagInput, setTagInput] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  // Kept while going back and forth, so that corrections aren't lost
  const [drafts, setDrafts] = useState(
    recipe?.ingredients.map(fromSaved) ?? [],
  );
  /** The valid recipe whose ingredients are being reviewed, if any. */
  const [reviewing, setReviewing] = useState<NewRecipe | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<unknown>(null);

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const lines = toLines(values.ingredients);
    // Includes a tag that was typed without pressing Enter
    const allTags = tidyTags([...tags, tagInput]);
    setTags(allTags);
    setTagInput('');

    const result = newRecipeSchema.safeParse({
      title: values.title,
      servings: toNumber(values.servings),
      prepMinutes: toNumber(values.prepMinutes),
      cookMinutes: toNumber(values.cookMinutes),
      ingredients: lines.map(parseIngredient),
      steps: toLines(values.steps),
      tags: allTags,
    });
    if (!result.success) {
      const { fieldErrors } = z.flattenError(result.error);
      setErrors(fieldErrors);
      const firstInvalid = FIELDS.find((field) => fieldErrors[field]);
      event.currentTarget
        .querySelector<HTMLElement>(`[name="${firstInvalid}"]`)
        ?.focus();
      return;
    }

    setErrors({});
    setSaveError(null);
    setDrafts(reviewIngredients(lines, drafts));
    setReviewing(result.data);
  }

  function save(newRecipe: NewRecipe) {
    setSaveError(null);
    setSaving(true);
    const saved = recipe
      ? updateRecipe(recipe.id, newRecipe)
      : addRecipe(newRecipe);
    saved.then(onSaved, (error: unknown) => {
      setSaving(false);
      setSaveError(error);
    });
  }

  /** The props that every text field shares. */
  function field(name: Field, hint?: string) {
    return {
      name,
      value: values[name],
      onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
        setValues({ ...values, [name]: event.target.value }),
      error: Boolean(errors[name]),
      helperText: errors[name]?.[0] ?? hint,
      fullWidth: true,
    };
  }

  if (reviewing) {
    return (
      <IngredientReview
        drafts={drafts}
        saving={saving}
        saveError={saveError}
        onChange={setDrafts}
        onSave={(ingredients) => save({ ...reviewing, ingredients })}
        onBack={() => setReviewing(null)}
      />
    );
  }

  const numeric = { htmlInput: { inputMode: 'numeric' } } as const;

  return (
    <Stack component="form" noValidate onSubmit={handleSubmit} spacing={3}>
      <Typography variant="h5" component="h2">
        {recipe ? 'Edit recipe' : 'Add a recipe'}
      </Typography>
      <TextField label="Title" required autoFocus {...field('title')} />
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
        <TextField
          label="Servings"
          slotProps={numeric}
          {...field('servings')}
        />
        <TextField
          label="Preparation (minutes)"
          slotProps={numeric}
          {...field('prepMinutes')}
        />
        <TextField
          label="Cooking (minutes)"
          slotProps={numeric}
          {...field('cookMinutes')}
        />
      </Stack>
      <TextField
        label="Ingredients"
        required
        multiline
        minRows={4}
        {...field('ingredients', 'One per line, such as 200 g plain flour')}
      />
      <TextField
        label="Steps"
        required
        multiline
        minRows={4}
        {...field('steps', 'One per line')}
      />
      <TagPicker
        tags={tags}
        input={tagInput}
        onChange={setTags}
        onInputChange={setTagInput}
      />
      <Stack direction="row" spacing={2}>
        <Button type="submit" variant="contained">
          Review ingredients
        </Button>
        <Button onClick={onCancel}>Cancel</Button>
      </Stack>
    </Stack>
  );
}

function toValues(recipe: Recipe): Values {
  return {
    title: recipe.title,
    servings: String(recipe.servings ?? ''),
    prepMinutes: String(recipe.prepMinutes ?? ''),
    cookMinutes: String(recipe.cookMinutes ?? ''),
    ingredients: recipe.ingredients
      .map(({ originalText }) => originalText)
      .join('\n'),
    steps: recipe.steps.join('\n'),
  };
}

/** Text that isn't a number becomes NaN, which the schema rejects. */
function toNumber(text: string): number | null {
  return text.trim() === '' ? null : Number(text);
}

/** Splits text into lines, dropping blank ones but not trimming the rest. */
function toLines(text: string): string[] {
  return text.split('\n').filter((line) => line.trim() !== '');
}
