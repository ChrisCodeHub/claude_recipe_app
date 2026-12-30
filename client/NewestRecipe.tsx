import { Box, ButtonBase, Container, Typography } from '@mui/material';
import type { RecipeSummary } from '../shared/recipe.ts';
import { describeRecipe } from './describeRecipe.ts';
import { Thumbnail } from './Thumbnail.tsx';
import { TWO_LINES } from './twoLines.ts';

type Props = { recipe: RecipeSummary; onOpen: (id: number) => void };

/** Shows off the newest recipe, in a banner that continues the header. */
export function NewestRecipe({ recipe, onOpen }: Props) {
  return (
    <Box
      component="section"
      aria-label="Newest recipe"
      sx={{ bgcolor: 'banner.main', color: 'banner.contrastText' }}
    >
      <Container maxWidth="lg" sx={{ pt: 1, pb: { xs: 3, md: 5 } }}>
        <ButtonBase
          onClick={() => onOpen(recipe.id)}
          sx={{
            display: 'grid',
            gridTemplateColumns: {
              xs: 'minmax(0, 1fr)',
              md: 'minmax(0, 3fr) minmax(0, 2fr)',
            },
            alignItems: 'center',
            gap: { xs: 2, md: 5 },
            width: '100%',
            textAlign: 'left',
            borderRadius: '28px',
          }}
        >
          <Thumbnail
            key={recipe.photoFilename}
            filename={recipe.photoFilename}
            size="banner"
          />
          <Box component="span" sx={{ display: 'grid', gap: 1 }}>
            <Typography component="span" sx={{ fontWeight: 700 }}>
              Newest recipe
            </Typography>
            <Typography
              component="span"
              variant="h2"
              sx={{
                ...TWO_LINES,
                fontSize: { xs: '2.25rem', md: '3.5rem' },
                lineHeight: 1.1,
              }}
            >
              {recipe.title}
            </Typography>
            <Typography component="span" sx={{ fontSize: '1.125rem' }}>
              {describeRecipe(recipe)}
            </Typography>
          </Box>
        </ButtonBase>
      </Container>
    </Box>
  );
}
