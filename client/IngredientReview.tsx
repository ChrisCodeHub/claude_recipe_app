import {
  Alert,
  Box,
  Button,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useState, type ChangeEvent, type SubmitEvent } from 'react';
import { z } from 'zod';
import { ingredientSchema, UNITS, type Ingredient } from '../shared/recipe.ts';
import { suggestUnit } from '../shared/parseIngredient.ts';
import { isNotFound } from './api.ts';
import { toIngredient, type Draft } from './reviewIngredients.ts';

type Field = 'quantity' | 'unit' | 'name';

type Props = {
  drafts: Draft[];
  saving: boolean;
  /** Why the last save failed, or null. */
  saveError: unknown;
  onChange: (drafts: Draft[]) => void;
  onSave: (ingredients: Ingredient[]) => void;
  onBack: () => void;
};

/** Shows how each ingredient line was split, for correction before saving. */
export function IngredientReview({
  drafts,
  saving,
  saveError,
  onChange,
  onSave,
  onBack,
}: Props) {
  // Messages by field name, such as "0.quantity"
  const [errors, setErrors] = useState<Record<string, string>>({});

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();

    const result = z
      .array(ingredientSchema)
      .safeParse(drafts.map(toIngredient));
    if (!result.success) {
      const messages = result.error.issues.map(
        ({ path, message }) => [path.join('.'), message] as const,
      );
      setErrors(Object.fromEntries(messages));
      event.currentTarget
        .querySelector<HTMLElement>(`[name="${messages[0]?.[0]}"]`)
        ?.focus();
      return;
    }

    setErrors({});
    onSave(result.data);
  }

  function change(index: number, values: Partial<Draft>) {
    onChange(
      drafts.map((draft, i) => (i === index ? { ...draft, ...values } : draft)),
    );
  }

  /** The props that every field shares. */
  function field(index: number, name: Field) {
    const key = `${index}.${name}`;
    return {
      name: key,
      value: drafts[index]?.[name],
      onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
        change(index, { [name]: event.target.value }),
      error: Boolean(errors[key]),
      helperText: errors[key],
      disabled: saving,
    };
  }

  return (
    <Stack component="form" noValidate onSubmit={handleSubmit} spacing={3}>
      <Typography variant="h5" component="h2">
        Review ingredients
      </Typography>
      <Typography>
        Check how each line was split, and correct anything that’s wrong. The
        recipe will still show your original lines.
      </Typography>
      {drafts.map((draft, index) => (
        <Box key={index} role="group" aria-label={draft.originalText.trim()}>
          <Typography sx={{ mb: 1.5, overflowWrap: 'anywhere' }}>
            {draft.originalText}
          </Typography>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField
              label="Quantity"
              autoFocus={index === 0}
              sx={{ width: { sm: 160 } }}
              {...field(index, 'quantity')}
            />
            <TextField
              label="Unit"
              select
              slotProps={{
                select: { native: true },
                inputLabel: { shrink: true },
              }}
              sx={{ width: { sm: 110 } }}
              {...field(index, 'unit')}
            >
              <option value="">None</option>
              {UNITS.map((unit) => (
                <option key={unit}>{unit}</option>
              ))}
            </TextField>
            <TextField
              label="Name"
              required
              sx={{ flexGrow: 1 }}
              {...field(index, 'name')}
            />
          </Stack>
          <UnitSuggestion
            draft={draft}
            disabled={saving}
            onAccept={(values, button) => {
              change(index, values);
              // The button is about to go, so move on to what it changed
              button.form
                ?.querySelector<HTMLElement>(`[name="${index}.unit"]`)
                ?.focus();
            }}
          />
        </Box>
      ))}
      {Boolean(saveError) && (
        <Alert severity="error">
          {isNotFound(saveError)
            ? 'This recipe no longer exists, so it can’t be saved. Someone may have deleted it. Your text is still here, so you can go back and copy it into a new recipe.'
            : 'The recipe couldn’t be saved, but your text is still here. Check that the server is running, then try again.'}
        </Alert>
      )}
      <Stack direction="row" spacing={2}>
        <Button type="submit" variant="contained" disabled={saving}>
          {saving ? 'Saving…' : 'Save recipe'}
        </Button>
        <Button onClick={onBack} disabled={saving}>
          Back
        </Button>
      </Stack>
    </Stack>
  );
}

/** Offers to correct a likely typo of a unit, such as "2 tbps sugar". */
function UnitSuggestion({
  draft,
  disabled,
  onAccept,
}: {
  draft: Draft;
  disabled: boolean;
  onAccept: (
    values: Pick<Draft, 'unit' | 'name'>,
    button: HTMLButtonElement,
  ) => void;
}) {
  const isCount = draft.quantity.trim() !== '' && draft.unit === '';
  const suggestion = isCount ? suggestUnit(draft.name.trim()) : null;
  if (!suggestion) return null;

  return (
    <Button
      size="small"
      disabled={disabled}
      onClick={(event) => onAccept(suggestion, event.currentTarget)}
      // Units are written in lower case
      sx={{ mt: 1, textTransform: 'none' }}
    >
      Did you mean {suggestion.unit}?
    </Button>
  );
}
