import { Alert, Box, Button, Card, Stack, Typography } from '@mui/material';
import { useCallback } from 'react';
import type { Recipe } from '../shared/recipe.ts';
import { getRecipe, isNotFound, photoUrl } from './api.ts';
import { formatMinutes } from './formatMinutes.ts';
import { RecipeMenu } from './RecipeMenu.tsx';
import { Tags } from './Tags.tsx';
import { useLoad } from './useLoad.ts';
import { useRecipePhoto, type RecipePhoto } from './useRecipePhoto.ts';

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

  return (
    <>
      {/* Focused because the row that opened this page has gone */}
      <Button autoFocus onClick={onBack} sx={{ mb: 2 }}>
        Back to recipes
      </Button>
      {error ? (
        <LoadError error={error} onRetry={retry} />
      ) : recipe ? (
        <Details
          recipe={recipe}
          onEdit={() => onEdit(recipe)}
          onDeleted={onDeleted}
        />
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

type DetailsProps = {
  recipe: Recipe;
  onEdit: () => void;
  onDeleted: () => void;
};

function Details({ recipe, onEdit, onDeleted }: DetailsProps) {
  const photo = useRecipePhoto(recipe);

  return (
    <Box component="article" sx={{ overflowWrap: 'anywhere' }}>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: {
            xs: 'minmax(0, 1fr)',
            md: photo.filename ? 'repeat(2, minmax(0, 1fr))' : 'minmax(0, 1fr)',
          },
          alignItems: 'center',
          gap: { xs: 3, md: 6 },
          mb: { xs: 4, md: 6 },
        }}
      >
        <Stack spacing={2} sx={{ alignItems: 'flex-start' }}>
          <Typography
            variant="h3"
            component="h2"
            sx={{ fontSize: { xs: '2.25rem', md: '3.25rem' }, lineHeight: 1.1 }}
          >
            {recipe.title}
          </Typography>
          <Facts recipe={recipe} />
          <Tags tags={recipe.tags} />
          <div>
            <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1.5 }}>
              <Button variant="contained" onClick={onEdit}>
                Edit recipe
              </Button>
              <RecipeMenu recipe={recipe} photo={photo} onDeleted={onDeleted} />
            </Stack>
            <PhotoProgress photo={photo} />
          </div>
        </Stack>
        {photo.filename && (
          <Box
            component="img"
            src={photoUrl(photo.filename)}
            alt={`Photo of ${recipe.title}`}
            sx={{
              // Above the title when there is one column
              order: { xs: -1, md: 0 },
              display: 'block',
              width: '100%',
              aspectRatio: '4 / 3',
              objectFit: 'cover',
              borderRadius: 2,
            }}
          />
        )}
      </Box>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: {
            xs: 'minmax(0, 1fr)',
            md: 'minmax(0, 1fr) minmax(0, 2fr)',
          },
          alignItems: 'start',
          gap: { xs: 4, md: 6 },
        }}
      >
        <Ingredients
          lines={recipe.ingredients.map(({ originalText }) => originalText)}
        />
        <Steps steps={recipe.steps} />
      </Box>
    </Box>
  );
}

/** Shows how a change to the photo is going, because the menu has closed. */
function PhotoProgress({ photo }: { photo: RecipePhoto }) {
  return (
    <>
      {/* Never hidden, even when empty, or screen readers may miss changes */}
      <Typography role="status" sx={{ '&:not(:empty)': { mt: 1.5 } }}>
        {photo.busy === 'saving' && 'Saving photo…'}
        {photo.busy === 'removing' && 'Removing photo…'}
      </Typography>
      {photo.problem && (
        <Alert severity="error" sx={{ mt: 1.5 }}>
          {photo.problem}
        </Alert>
      )}
    </>
  );
}

/** Shows the times and servings, leaving out any that weren't entered. */
function Facts({ recipe }: { recipe: Recipe }) {
  const { prepMinutes, cookMinutes, servings } = recipe;
  const facts: [label: string, value: string][] = [];
  if (prepMinutes !== null) facts.push(['Prep', formatMinutes(prepMinutes)]);
  if (cookMinutes !== null) facts.push(['Cook', formatMinutes(cookMinutes)]);
  if (servings !== null) facts.push(['Serves', String(servings)]);
  if (facts.length === 0) return null;

  return (
    <Stack
      component="dl"
      direction="row"
      sx={{ flexWrap: 'wrap', columnGap: 4, rowGap: 1 }}
    >
      {facts.map(([label, value]) => (
        <div key={label}>
          <Typography component="dt" variant="body2" color="textSecondary">
            {label}
          </Typography>
          <Typography
            component="dd"
            sx={{ m: 0, fontSize: '1.25rem', fontWeight: 700 }}
          >
            {value}
          </Typography>
        </div>
      ))}
    </Stack>
  );
}

// Safari doesn't treat a list without markers as a list unless it has this role
const PLAIN_LIST = { role: 'list', sx: { listStyle: 'none', m: 0, p: 0 } };

function Ingredients({ lines }: { lines: string[] }) {
  return (
    <Card component="section" elevation={0} sx={{ p: { xs: 2.5, md: 3.5 } }}>
      <SectionTitle>Ingredients</SectionTitle>
      <Box component="ul" aria-label="Ingredients" {...PLAIN_LIST}>
        {lines.map((line, index) => (
          <Typography
            key={index}
            component="li"
            sx={{
              py: 1,
              '&:not(:last-child)': { borderBottom: 1, borderColor: 'divider' },
            }}
          >
            {line}
          </Typography>
        ))}
      </Box>
    </Card>
  );
}

function Steps({ steps }: { steps: string[] }) {
  return (
    // The padding lines its title up with the one in the ingredients card
    <Box component="section" sx={{ pt: { md: 3.5 } }}>
      <SectionTitle>Steps</SectionTitle>
      <Box component="ol" aria-label="Steps" {...PLAIN_LIST}>
        {steps.map((step, index) => (
          <Typography
            key={index}
            component="li"
            sx={{
              display: 'flex',
              alignItems: 'baseline',
              gap: 2,
              py: 1.25,
              fontSize: '1.125rem',
              counterIncrement: 'step',
              '&::before': {
                content: 'counter(step)',
                flexShrink: 0,
                minWidth: '2rem',
                typography: 'h5',
                color: 'primary.main',
              },
            }}
          >
            {/* Can shrink, so that a long word wraps */}
            <Box component="span" sx={{ minWidth: 0 }}>
              {step}
            </Box>
          </Typography>
        ))}
      </Box>
    </Box>
  );
}

function SectionTitle({ children }: { children: string }) {
  return (
    <Typography variant="h5" component="h3" sx={{ mb: 1 }}>
      {children}
    </Typography>
  );
}
