import {
  Alert,
  Button,
  List,
  ListItem,
  ListItemText,
  Typography,
} from '@mui/material';
import { useEffect, useState } from 'react';
import type { RecipeSummary } from '../shared/recipe.ts';
import { listRecipes } from './api.ts';

export function RecipeList() {
  const [recipes, setRecipes] = useState<RecipeSummary[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    listRecipes(controller.signal).then(setRecipes, () => {
      // Aborted means the component has gone, not that loading failed
      if (!controller.signal.aborted) setFailed(true);
    });
    return () => controller.abort();
  }, [attempt]);

  function retry() {
    setFailed(false);
    setAttempt(attempt + 1);
  }

  if (failed) {
    return (
      <Alert
        severity="error"
        action={
          <Button color="inherit" size="small" onClick={retry}>
            Try again
          </Button>
        }
      >
        The recipes couldn’t be loaded. Check that the server is running.
      </Alert>
    );
  }
  if (!recipes) return <Typography>Loading recipes…</Typography>;
  if (recipes.length === 0) {
    return <Typography>No recipes yet. Add your first one.</Typography>;
  }

  return (
    <List aria-label="Recipes">
      {recipes.map((recipe) => (
        <ListItem key={recipe.id} divider disableGutters>
          <ListItemText
            primary={recipe.title}
            secondary={describe(recipe)}
            sx={{ overflowWrap: 'anywhere' }}
          />
        </ListItem>
      ))}
    </List>
  );
}

/** Summarises the optional details, such as "Serves 4 · Prep 10 min". */
function describe({
  servings,
  prepMinutes,
  cookMinutes,
}: RecipeSummary): string {
  const details: string[] = [];
  if (servings !== null) details.push(`Serves ${servings}`);
  if (prepMinutes !== null) details.push(`Prep ${prepMinutes} min`);
  if (cookMinutes !== null) details.push(`Cook ${cookMinutes} min`);
  return details.join(' · ');
}
