import { Box, Button, ButtonBase, Stack, Typography } from '@mui/material';
import { useId } from 'react';
import type { RecipeSummary } from '../shared/recipe.ts';
import { describeRecipe } from './describeRecipe.ts';
import type { Shelf } from './shelves.ts';
import { Thumbnail } from './Thumbnail.tsx';
import { TWO_LINES } from './twoLines.ts';

type Props = {
  shelf: Shelf;
  onOpen: (id: number) => void;
  onSeeAll: () => void;
};

/** A row of the newest recipes with one tag. */
export function RecipeShelf({ shelf, onOpen, onSeeAll }: Props) {
  const headingId = useId();

  return (
    <Box component="section" aria-labelledby={headingId} sx={{ mb: 4 }}>
      <Stack
        direction="row"
        sx={{ alignItems: 'center', justifyContent: 'space-between', gap: 2 }}
      >
        <Typography
          id={headingId}
          variant="h5"
          component="h2"
          sx={{
            ...TWO_LINES,
            '&::first-letter': { textTransform: 'uppercase' },
          }}
        >
          {shelf.tag}
        </Typography>
        <Button
          aria-label={`See all ${shelf.tag}`}
          onClick={onSeeAll}
          sx={{ flexShrink: 0 }}
        >
          See all
        </Button>
      </Stack>
      <Box
        component="ul"
        // Safari doesn't treat a list without markers as one unless told to
        role="list"
        sx={{
          listStyle: 'none',
          display: 'grid',
          // On a phone the shelf scrolls, and reaches both edges of the screen
          gridTemplateColumns: { sm: 'repeat(4, minmax(0, 1fr))' },
          gridAutoFlow: { xs: 'column', sm: 'row' },
          // Narrow enough for part of a third recipe to show on a small phone
          gridAutoColumns: { xs: '140px', sm: 'auto' },
          overflowX: { xs: 'auto', sm: 'visible' },
          gap: { xs: 2, md: 3 },
          mx: { xs: -2, sm: 0 },
          my: 0,
          px: { xs: 2, sm: 0 },
          // Room for the focus ring, which scrolling would otherwise cut off
          py: 0.5,
        }}
      >
        {shelf.recipes.map((recipe) => (
          <li key={recipe.id}>
            <Card recipe={recipe} onOpen={() => onOpen(recipe.id)} />
          </li>
        ))}
      </Box>
    </Box>
  );
}

function Card({
  recipe,
  onOpen,
}: {
  recipe: RecipeSummary;
  onOpen: () => void;
}) {
  return (
    <ButtonBase
      onClick={onOpen}
      sx={{
        display: 'block',
        width: '100%',
        textAlign: 'left',
        borderRadius: '24px',
      }}
    >
      <Thumbnail
        key={recipe.photoFilename}
        filename={recipe.photoFilename}
        size="shelf"
      />
      <Typography
        component="span"
        variant="h6"
        sx={{ ...TWO_LINES, mt: 1, fontSize: '1.125rem', lineHeight: 1.2 }}
      >
        {recipe.title}
      </Typography>
      <Typography
        component="span"
        variant="body2"
        color="textSecondary"
        sx={{ display: 'block', mt: 0.5 }}
      >
        {describeRecipe(recipe)}
      </Typography>
    </ButtonBase>
  );
}
