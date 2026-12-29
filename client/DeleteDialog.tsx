import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  TextField,
} from '@mui/material';
import { useState, type SubmitEvent } from 'react';
import type { Recipe } from '../shared/recipe.ts';
import { deleteRecipe, isNotFound } from './api.ts';

const CONFIRMATION = 'permanently delete';

type Props = { recipe: Recipe; onDeleted: () => void; onCancel: () => void };

export function DeleteDialog({ recipe, onDeleted, onCancel }: Props) {
  const [typed, setTyped] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [failed, setFailed] = useState(false);
  const confirmed = typed === CONFIRMATION;

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!confirmed || deleting) return;

    setFailed(false);
    setDeleting(true);
    deleteRecipe(recipe.id).then(onDeleted, (error: unknown) => {
      // Someone else deleted it first, which is what the user wanted anyway
      if (isNotFound(error)) {
        onDeleted();
        return;
      }
      setDeleting(false);
      setFailed(true);
    });
  }

  return (
    <Dialog open onClose={deleting ? undefined : onCancel} fullWidth>
      <form noValidate onSubmit={handleSubmit}>
        <DialogTitle>Delete recipe?</DialogTitle>
        <DialogContent>
          <DialogContentText sx={{ mb: 2, overflowWrap: 'anywhere' }}>
            “{recipe.title}” will be deleted for everyone. This can’t be undone.
          </DialogContentText>
          <TextField
            label={`Type “${CONFIRMATION}” to confirm`}
            autoFocus
            fullWidth
            margin="dense"
            autoComplete="off"
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            disabled={deleting}
          />
          {failed && (
            <Alert severity="error" sx={{ mt: 2 }}>
              The recipe couldn’t be deleted. Check that the server is running,
              then try again.
            </Alert>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={onCancel} disabled={deleting}>
            Cancel
          </Button>
          <Button
            type="submit"
            color="error"
            variant="contained"
            disabled={!confirmed || deleting}
          >
            {deleting ? 'Deleting…' : 'Delete'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
