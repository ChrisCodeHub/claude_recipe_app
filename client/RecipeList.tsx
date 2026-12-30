import { Box, List, ListItem, ListItemButton, Typography } from '@mui/material';
import type { Ref } from 'react';
import type { RecipeSummary } from '../shared/recipe.ts';
import { describeRecipe } from './describeRecipe.ts';
import { Tags } from './Tags.tsx';
import { Thumbnail } from './Thumbnail.tsx';
import { TWO_LINES } from './twoLines.ts';

type Props = {
  recipes: RecipeSummary[];
  /** Whether these are only the recipes that match a search or tags. */
  filtered: boolean;
  headingRef: Ref<HTMLHeadingElement>;
  onOpen: (id: number) => void;
};

export function RecipeList({ recipes, filtered, headingRef, onOpen }: Props) {
  return (
    <>
      <Typography
        ref={headingRef}
        variant="h5"
        component="h2"
        // Lets the page move the focus here, but not the Tab key
        tabIndex={-1}
        sx={{ outline: 'none' }}
      >
        {filtered ? 'Matching recipes' : 'All recipes'}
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
        {recipes.map((recipe) => (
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
                    ...TWO_LINES,
                    fontWeight: 700,
                    lineHeight: 1.25,
                  }}
                >
                  {recipe.title}
                </Typography>
                <Typography variant="body2" color="textSecondary">
                  {describeRecipe(recipe)}
                </Typography>
                {filtered && (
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
