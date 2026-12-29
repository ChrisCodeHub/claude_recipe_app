import { Alert, Box, Button, Chip, Stack, Typography } from '@mui/material';
import { useCallback, useState } from 'react';
import type { Recipe } from '../shared/recipe.ts';
import { getRecipe, isNotFound } from './api.ts';
import { DeleteDialog } from './DeleteDialog.tsx';
import { describeRecipe } from './describeRecipe.ts';
import { useLoad } from './useLoad.ts';

type Props = {
  id: number;
  onBack: () => void;
  onEdit: (recipe: Recipe) => void;
  onDeleted: () => void;
};

export function RecipeView({ id, onBack, onEdit, onDeleted }: Props) {
  const load = useCallback(
    (signal: AbortSignal) => getRecipe(id, signal),
    [id],
  );
  const { data: recipe, error, retry } = useLoad(load);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  return (
    <>
      {/* Focused because the row that opened this page has gone */}
      <Button autoFocus onClick={onBack} sx={{ mb: 2 }}>
        Back to recipes
      </Button>
      {error ? (
        <LoadError error={error} onRetry={retry} />
      ) : recipe ? (
        <>
          <Details recipe={recipe} />
          <Stack direction="row" spacing={2} sx={{ mt: 2 }}>
            <Button variant="contained" onClick={() => onEdit(recipe)}>
              Edit recipe
            </Button>
            <Button color="error" onClick={() => setConfirmingDelete(true)}>
              Delete recipe
            </Button>
          </Stack>
          {confirmingDelete && (
            <DeleteDialog
              recipe={recipe}
              onDeleted={onDeleted}
              onCancel={() => setConfirmingDelete(false)}
            />
          )}
        </>
      ) : (
        <Typography>Loading recipe…</Typography>
      )}
    </>
  );
}

function LoadError({
  error,
  onRetry,
}: {
  error: unknown;
  onRetry: () => void;
}) {
  if (isNotFound(error)) {
    return (
      <Alert severity="warning">
        This recipe no longer exists. Someone may have deleted it.
      </Alert>
    );
  }
  return (
    <Alert
      severity="error"
      action={
        <Button color="inherit" size="small" onClick={onRetry}>
          Try again
        </Button>
      }
    >
      The recipe couldn’t be loaded. Check that the server is running.
    </Alert>
  );
}

function Details({ recipe }: { recipe: Recipe }) {
  return (
    <Box component="article" sx={{ overflowWrap: 'anywhere' }}>
      <Typography variant="h4" component="h2">
        {recipe.title}
      </Typography>
      <Typography color="textSecondary">{describeRecipe(recipe)}</Typography>
      {recipe.tags.length > 0 && <Tags tags={recipe.tags} />}
      <Lines
        title="Ingredients"
        as="ul"
        lines={recipe.ingredients.map(({ originalText }) => originalText)}
      />
      <Lines title="Steps" as="ol" lines={recipe.steps} />
    </Box>
  );
}

function Tags({ tags }: { tags: string[] }) {
  return (
    <Stack
      component="ul"
      aria-label="Tags"
      direction="row"
      sx={{ flexWrap: 'wrap', gap: 1, mt: 1, mb: 0, p: 0 }}
    >
      {tags.map((tag) => (
        <Chip
          key={tag}
          component="li"
          size="small"
          label={tag}
          // Wraps a long tag, which would otherwise be cut short
          sx={{ height: 'auto', '& .MuiChip-label': { whiteSpace: 'normal' } }}
        />
      ))}
    </Stack>
  );
}

function Lines({
  title,
  as,
  lines,
}: {
  title: string;
  as: 'ul' | 'ol';
  lines: string[];
}) {
  return (
    <>
      <Typography variant="h6" component="h3" sx={{ mt: 3 }}>
        {title}
      </Typography>
      <Box component={as} aria-label={title} sx={{ mt: 1, pl: 4 }}>
        {lines.map((line, index) => (
          <Typography key={index} component="li" sx={{ mb: 0.5 }}>
            {line}
          </Typography>
        ))}
      </Box>
    </>
  );
}
