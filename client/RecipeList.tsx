import {
  Alert,
  Button,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  Typography,
} from '@mui/material';
import { listRecipes } from './api.ts';
import { describeRecipe } from './describeRecipe.ts';
import { useLoad } from './useLoad.ts';

type Props = { onOpen: (id: number) => void };

export function RecipeList({ onOpen }: Props) {
  const { data: recipes, error, retry } = useLoad(listRecipes);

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
  if (!recipes) return <Typography>Loading recipes…</Typography>;
  if (recipes.length === 0) {
    return <Typography>No recipes yet. Add your first one.</Typography>;
  }

  return (
    <List aria-label="Recipes">
      {recipes.map((recipe) => (
        <ListItem key={recipe.id} divider disablePadding>
          <ListItemButton onClick={() => onOpen(recipe.id)}>
            <ListItemText
              primary={recipe.title}
              secondary={describeRecipe(recipe)}
              sx={{ overflowWrap: 'anywhere' }}
            />
          </ListItemButton>
        </ListItem>
      ))}
    </List>
  );
}
