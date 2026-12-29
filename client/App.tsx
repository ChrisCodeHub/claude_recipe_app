import { AppBar, Button, Container, Toolbar, Typography } from '@mui/material';
import { useState } from 'react';
import type { Recipe } from '../shared/recipe.ts';
import { ApiStatus } from './ApiStatus.tsx';
import { RecipeForm } from './RecipeForm.tsx';
import { RecipeList } from './RecipeList.tsx';
import { RecipeView } from './RecipeView.tsx';

type Page =
  | { name: 'list' }
  | { name: 'add' }
  | { name: 'view'; id: number }
  | { name: 'edit'; recipe: Recipe };

export function App() {
  const [page, setPage] = useState<Page>({ name: 'list' });
  const showList = () => setPage({ name: 'list' });
  const showRecipe = (id: number) => setPage({ name: 'view', id });

  return (
    <>
      <AppBar position="static">
        <Toolbar>
          <ApiStatus />
          <Typography variant="h6" component="h1">
            Recipes
          </Typography>
        </Toolbar>
      </AppBar>
      <Container component="main" maxWidth="md" sx={{ py: 3 }}>
        {page.name === 'add' && (
          <RecipeForm onSaved={showList} onCancel={showList} />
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
        {page.name === 'list' && (
          <>
            <Button
              variant="contained"
              onClick={() => setPage({ name: 'add' })}
              sx={{ mb: 2 }}
            >
              Add recipe
            </Button>
            <RecipeList onOpen={showRecipe} />
          </>
        )}
      </Container>
    </>
  );
}
