import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Stack,
} from '@mui/material';
import { useRef, useState, type ChangeEvent } from 'react';
import type { Recipe } from '../shared/recipe.ts';
import { isNotFound, photoUrl, removePhoto, uploadPhoto } from './api.ts';
import { PHOTO_TYPES, PhotoProblem, resizePhoto } from './resizePhoto.ts';

type Props = {
  recipe: Recipe;
  /** The current photo, which can be newer than the recipe's. */
  filename: string | null;
  onChange: (filename: string | null) => void;
};

/** Shows a recipe's photo. Each change is saved straight away. */
export function RecipePhoto({ recipe, filename, onChange }: Props) {
  const [busy, setBusy] = useState<'saving' | 'removing' | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [confirmingRemove, setConfirmingRemove] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  async function save(file: File) {
    setProblem(null);
    setBusy('saving');
    try {
      onChange(await uploadPhoto(recipe.id, await resizePhoto(file)));
    } catch (error) {
      setProblem(describeProblem(error, 'saved'));
    }
    setBusy(null);
  }

  async function remove() {
    setConfirmingRemove(false);
    setProblem(null);
    setBusy('removing');
    try {
      await removePhoto(recipe.id);
      onChange(null);
    } catch (error) {
      setProblem(describeProblem(error, 'removed'));
    }
    setBusy(null);
  }

  function handleChoose(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // Cleared so that choosing the same file again still counts as a change
    event.target.value = '';
    if (file) void save(file);
  }

  return (
    <Box>
      {filename && (
        <Box
          component="img"
          src={photoUrl(filename)}
          alt={`Photo of ${recipe.title}`}
          sx={{
            display: 'block',
            width: '100%',
            aspectRatio: '4 / 3',
            objectFit: 'cover',
            borderRadius: 2,
            mb: 1,
          }}
        />
      )}
      <input
        ref={fileInput}
        type="file"
        accept={PHOTO_TYPES.join(',')}
        hidden
        onChange={handleChoose}
      />
      <Stack direction="row" spacing={1}>
        <Button
          size="small"
          disabled={busy !== null}
          onClick={() => fileInput.current?.click()}
        >
          {busy === 'saving'
            ? 'Saving photo…'
            : filename
              ? 'Replace photo'
              : 'Add photo'}
        </Button>
        {filename && (
          <Button
            size="small"
            color="error"
            disabled={busy !== null}
            onClick={() => setConfirmingRemove(true)}
          >
            {busy === 'removing' ? 'Removing photo…' : 'Remove photo'}
          </Button>
        )}
      </Stack>
      {problem && (
        <Alert severity="error" sx={{ mt: 1 }}>
          {problem}
        </Alert>
      )}
      <Dialog
        open={confirmingRemove}
        onClose={() => setConfirmingRemove(false)}
        aria-labelledby="remove-photo-title"
      >
        <DialogTitle id="remove-photo-title">Remove photo?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            The photo will be deleted for everyone. This can’t be undone.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button autoFocus onClick={() => setConfirmingRemove(false)}>
            Cancel
          </Button>
          <Button
            color="error"
            variant="contained"
            onClick={() => void remove()}
          >
            Remove
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

function describeProblem(error: unknown, action: 'saved' | 'removed'): string {
  if (error instanceof PhotoProblem) return error.message;
  if (isNotFound(error)) {
    return 'This recipe no longer exists. Someone may have deleted it.';
  }
  return `The photo couldn’t be ${action}. Check that the server is running, then try again.`;
}
