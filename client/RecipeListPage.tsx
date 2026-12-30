import { Alert, Button, Container, Typography } from '@mui/material';
import { useCallback, useEffect, useRef } from 'react';
import { listRecipes, type Filter } from './api.ts';
import { NewestRecipe } from './NewestRecipe.tsx';
import { RecipeFilter } from './RecipeFilter.tsx';
import { RecipeList } from './RecipeList.tsx';
import { RecipeShelf } from './RecipeShelf.tsx';
import { chooseShelves } from './shelves.ts';
import { useLoad } from './useLoad.ts';

type Props = {
  filter: Filter;
  onFilter: (filter: Filter) => void;
  onOpen: (id: number) => void;
};

export function RecipeListPage({ filter, onFilter, onOpen }: Props) {
  const load = useCallback(
    async (signal: AbortSignal) => ({
      recipes: await listRecipes(filter, signal),
      // Kept with the recipes, because the filter can change before they do
      filtered: filter.search.trim() !== '' || filter.tags.length > 0,
    }),
    [filter],
  );
  const { data, error, retry } = useLoad(load);
  const heading = useRef<HTMLHeadingElement>(null);
  const focusResults = useRef(false);

  // The "See all" button goes when the results arrive, so the focus moves to them
  useEffect(() => {
    if (!focusResults.current || !data?.filtered) return;
    focusResults.current = false;
    heading.current?.focus();
  }, [data]);

  function changeFilter(changed: Filter) {
    // In case the results of "See all" never arrived
    focusResults.current = false;
    onFilter(changed);
  }

  function seeAll(tag: string) {
    focusResults.current = true;
    onFilter({ ...filter, tags: [tag] });
  }

  // The newest recipe and the shelves need every recipe, so they are hidden
  // while there is a filter
  const everything = data && !data.filtered && !error ? data.recipes : [];
  const newest = everything[0];

  return (
    <>
      {newest && <NewestRecipe recipe={newest} onOpen={onOpen} />}
      <Container maxWidth="lg" sx={{ py: 3 }}>
        <RecipeFilter filter={filter} onChange={changeFilter} />
        {chooseShelves(everything).map((shelf) => (
          <RecipeShelf
            key={shelf.tag}
            shelf={shelf}
            onOpen={onOpen}
            onSeeAll={() => seeAll(shelf.tag)}
          />
        ))}
        {error ? (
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
        ) : !data ? (
          <Typography>Loading recipes…</Typography>
        ) : data.recipes.length === 0 ? (
          <Typography>
            {data.filtered
              ? 'No recipes match. Try a different search or different tags.'
              : 'No recipes yet. Add your first one.'}
          </Typography>
        ) : (
          <RecipeList {...data} headingRef={heading} onOpen={onOpen} />
        )}
      </Container>
    </>
  );
}
