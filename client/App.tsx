import { AppBar, Button, Container, Toolbar, Typography } from '@mui/material';
import { useState } from 'react';
import { ApiStatus } from './ApiStatus.tsx';
import { RecipeForm } from './RecipeForm.tsx';
import { RecipeList } from './RecipeList.tsx';

export function App() {
  const [adding, setAdding] = useState(false);
  const showList = () => setAdding(false);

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
        {adding ? (
          <RecipeForm onSaved={showList} onCancel={showList} />
        ) : (
          <>
            <Button
              variant="contained"
              onClick={() => setAdding(true)}
              sx={{ mb: 2 }}
            >
              Add recipe
            </Button>
            <RecipeList />
          </>
        )}
      </Container>
    </>
  );
}
