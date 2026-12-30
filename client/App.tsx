import {
  AppBar,
  Box,
  Button,
  Container,
  Toolbar,
  Typography,
} from '@mui/material';
import { useState } from 'react';
import type { Recipe } from '../shared/recipe.ts';
import type { Filter } from './api.ts';
import { ApiStatus } from './ApiStatus.tsx';
import { RecipeForm } from './RecipeForm.tsx';
import { RecipeListPage } from './RecipeListPage.tsx';
import { RecipeView } from './RecipeView.tsx';

type Page =
  | { name: 'list' }
  | { name: 'add' }
  | { name: 'view'; id: number }
  | { name: 'edit'; recipe: Recipe };

const NO_FILTER: Filter = { search: '', tags: [] };

export function App() {
  const [page, setPage] = useState<Page>({ name: 'list' });
  // Kept here so that it survives opening a recipe and going back
  const [filter, setFilter] = useState(NO_FILTER);
  const showList = () => setPage({ name: 'list' });
  const showRecipe = (id: number) => setPage({ name: 'view', id });

  function handleAdded() {
    // Otherwise the new recipe could be hidden
    setFilter(NO_FILTER);
    showList();
  }

  return (
    <>
      {/* Without enableColorOnDark, the dark theme would ignore the colour */}
      <AppBar position="static" color="banner" enableColorOnDark elevation={0}>
        {/* Leaves room for the button's focus ring */}
        <Toolbar variant="dense" sx={{ minHeight: 56 }}>
          <ApiStatus />
          <Typography variant="h6" component="h1" sx={{ flexGrow: 1 }}>
            Recipes
          </Typography>
          {page.name === 'list' && (
            <Button
              variant="contained"
              onClick={() => setPage({ name: 'add' })}
            >
              Add recipe
            </Button>
          )}
        </Toolbar>
      </AppBar>
      <Box component="main">
        {page.name === 'list' ? (
          <RecipeListPage
            filter={filter}
            onFilter={setFilter}
            onOpen={showRecipe}
          />
        ) : (
          <Container
            // The recipe page has columns, but the forms don't
            maxWidth={page.name === 'view' ? 'lg' : 'md'}
            sx={{ py: 3 }}
          >
            {page.name === 'add' && (
              <RecipeForm onSaved={handleAdded} onCancel={showList} />
            )}
            {page.name === 'view' && (
              <RecipeView
                id={page.id}
                onBack={showList}
                onEdit={(recipe) => setPage({ name: 'edit', recipe })}
                onDeleted={showList}
              />
            )}
            {page.name === 'edit' && (
              <RecipeForm
                recipe={page.recipe}
                onSaved={() => showRecipe(page.recipe.id)}
                onCancel={() => showRecipe(page.recipe.id)}
              />
            )}
          </Container>
        )}
      </Box>
    </>
  );
}
