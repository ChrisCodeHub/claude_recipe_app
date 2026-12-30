import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Menu,
  MenuItem,
} from '@mui/material';
import { useRef, useState, type ChangeEvent } from 'react';
import type { Recipe } from '../shared/recipe.ts';
import { DeleteDialog } from './DeleteDialog.tsx';
import { PHOTO_TYPES } from './resizePhoto.ts';
import type { RecipePhoto } from './useRecipePhoto.ts';

type Confirming = 'remove photo' | 'delete recipe';

type Props = { recipe: Recipe; photo: RecipePhoto; onDeleted: () => void };

/** The "More" button, with the less common things to do with a recipe. */
export function RecipeMenu({ recipe, photo, onDeleted }: Props) {
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState<Confirming | null>(null);
  /** The pop-up to open once the menu has closed, if any. */
  const next = useRef<Confirming | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  function choosePhoto() {
    setOpen(false);
    fileInput.current?.click();
  }

  function confirm(action: Confirming) {
    next.current = action;
    setOpen(false);
  }

  // Waiting until now means that the focus is back on the button, so it returns
  // there again when the pop-up closes
  function handleMenuClosed() {
    setConfirming(next.current);
    next.current = null;
  }

  function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // Cleared so that choosing the same file again still counts as a change
    event.target.value = '';
    if (file) void photo.save(file);
  }

  return (
    <>
      <Button
        ref={button}
        id="more-button"
        variant="outlined"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? 'more-menu' : undefined}
        onClick={() => setOpen(true)}
      >
        More
      </Button>
      <Menu
        id="more-menu"
        open={open}
        anchorEl={() => button.current}
        onClose={() => setOpen(false)}
        slotProps={{
          list: { 'aria-labelledby': 'more-button' },
          transition: { onExited: handleMenuClosed },
        }}
      >
        <MenuItem disabled={photo.busy !== null} onClick={choosePhoto}>
          {photo.filename ? 'Replace photo' : 'Add photo'}
        </MenuItem>
        {photo.filename && (
          <MenuItem
            disabled={photo.busy !== null}
            onClick={() => confirm('remove photo')}
          >
            Remove photo
          </MenuItem>
        )}
        <MenuItem
          onClick={() => confirm('delete recipe')}
          sx={{ color: 'error.main' }}
        >
          Delete recipe
        </MenuItem>
      </Menu>
      {/* Outside the menu, which has gone by the time a file is chosen */}
      <input
        ref={fileInput}
        type="file"
        accept={PHOTO_TYPES.join(',')}
        hidden
        onChange={handleFile}
      />
      <RemovePhotoDialog
        open={confirming === 'remove photo'}
        onCancel={() => setConfirming(null)}
        onConfirm={() => {
          setConfirming(null);
          void photo.remove();
        }}
      />
      {confirming === 'delete recipe' && (
        <DeleteDialog
          recipe={recipe}
          onDeleted={onDeleted}
          onCancel={() => setConfirming(null)}
        />
      )}
    </>
  );
}

type RemovePhotoDialogProps = {
  open: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

function RemovePhotoDialog({
  open,
  onCancel,
  onConfirm,
}: RemovePhotoDialogProps) {
  return (
    <Dialog open={open} onClose={onCancel} aria-labelledby="remove-photo-title">
      <DialogTitle id="remove-photo-title">Remove photo?</DialogTitle>
      <DialogContent>
        <DialogContentText>
          The photo will be deleted for everyone. This can’t be undone.
        </DialogContentText>
      </DialogContent>
      <DialogActions>
        <Button autoFocus onClick={onCancel}>
          Cancel
        </Button>
        <Button color="error" variant="contained" onClick={onConfirm}>
          Remove
        </Button>
      </DialogActions>
    </Dialog>
  );
}
