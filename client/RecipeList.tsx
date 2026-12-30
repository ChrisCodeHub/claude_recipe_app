import {
  Alert,
  Box,
  Button,
  List,
  ListItem,
  ListItemButton,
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
    <>
      <Typography variant="h5" component="h2">
        {data.filtered ? 'Matching recipes' : 'All recipes'}
      </Typography>
      <List
        aria-label="Recipes"
        sx={{
          display: 'grid',
          // As many columns as fit, which is three on a desktop
          gridTemplateColumns:
            'repeat(auto-fill, minmax(min(100%, 300px), 1fr))',
          columnGap: 4,
          overflowWrap: 'anywhere',
        }}
      >
        {data.recipes.map((recipe) => (
          <ListItem key={recipe.id} divider disablePadding>
            <ListItemButton
              onClick={() => onOpen(recipe.id)}
              sx={{ gap: 2, px: 1 }}
            >
              {/* The key gives a replaced photo a fresh start if the old one failed */}
              <Thumbnail
                key={recipe.photoFilename}
                filename={recipe.photoFilename}
              />
              <Box sx={{ minWidth: 0 }}>
                <Typography
                  sx={{
                    fontWeight: 700,
                    lineHeight: 1.25,
                    // Cuts a long title to two lines
                    display: '-webkit-box',
                    WebkitBoxOrient: 'vertical',
                    WebkitLineClamp: 2,
                    overflow: 'hidden',
                  }}
                >
                  {recipe.title}
                </Typography>
                <Typography variant="body2" color="textSecondary">
                  {describeRecipe(recipe)}
                </Typography>
                {data.filtered && (
                  <Box sx={{ mt: 0.5 }}>
                    <Tags tags={recipe.tags} insideButton />
                  </Box>
                )}
              </Box>
            </ListItemButton>
          </ListItem>
        ))}
      </List>
    </>
  );
}
