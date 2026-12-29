import {
  Alert,
  Box,
  Button,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  Typography,
} from '@mui/material';
import { useCallback } from 'react';
import { listRecipes, type Filter } from './api.ts';
import { describeRecipe } from './describeRecipe.ts';
import { Tags } from './Tags.tsx';
import { Thumbnail } from './Thumbnail.tsx';
import { useLoad } from './useLoad.ts';

type Props = { filter: Filter; onOpen: (id: number) => void };

export function RecipeList({ filter, onOpen }: Props) {
  const load = useCallback(
    async (signal: AbortSignal) => ({
      recipes: await listRecipes(filter, signal),
      // Kept with the recipes, because the filter can change before they do
      filtered: filter.search.trim() !== '' || filter.tags.length > 0,
    }),
    [filter],
  );
  const { data, error, retry } = useLoad(load);

  if (error) {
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
  if (!data) return <Typography>Loading recipes…</Typography>;
  if (data.recipes.length === 0) {
    return (
      <Typography>
        {data.filtered
          ? 'No recipes match. Try a different search or different tags.'
          : 'No recipes yet. Add your first one.'}
      </Typography>
    );
  }

  return (
    <List aria-label="Recipes" sx={{ overflowWrap: 'anywhere' }}>
      {data.recipes.map((recipe) => (
        <ListItem key={recipe.id} divider disablePadding>
          <ListItemButton
            onClick={() => onOpen(recipe.id)}
            sx={{ alignItems: 'flex-start', gap: 2 }}
          >
            {/* The key gives a replaced photo a fresh start if the old one failed */}
            <Thumbnail
              key={recipe.photoFilename}
              filename={recipe.photoFilename}
            />
            <Box sx={{ minWidth: 0 }}>
              <ListItemText
                primary={recipe.title}
                secondary={describeRecipe(recipe)}
              />
              <Tags tags={recipe.tags} insideButton />
            </Box>
          </ListItemButton>
        </ListItem>
      ))}
    </List>
  );
}
