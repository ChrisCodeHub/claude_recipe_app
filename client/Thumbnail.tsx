import { Box } from '@mui/material';
import { useState } from 'react';
import { photoUrl } from './api.ts';

/**
 * A small square photo, or a plain square if there is none or it can't be
 * loaded. It has no text description, because the recipe's title is beside it.
 */
export function Thumbnail({ filename }: { filename: string | null }) {
  const [failed, setFailed] = useState(false);
  const square = {
    flexShrink: 0,
    width: 56,
    height: 56,
    borderRadius: 1,
    bgcolor: 'placeholder.main',
  };

  if (!filename || failed) return <Box component="span" sx={square} />;
  return (
    <Box
      component="img"
      src={photoUrl(filename)}
      alt=""
      // These are full-size photos, so only those near the screen are fetched
      loading="lazy"
      onError={() => setFailed(true)}
      sx={{ ...square, objectFit: 'cover' }}
    />
  );
}
