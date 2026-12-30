import { Box } from '@mui/material';
import { useState } from 'react';
import { photoUrl } from './api.ts';

/**
 * A small square photo, or a cooking pot if there is none or it can't be
 * loaded. It has no text description, because the recipe's title is beside it.
 */
export function Thumbnail({ filename }: { filename: string | null }) {
  const [failed, setFailed] = useState(false);
  const square = {
    flexShrink: 0,
    width: 60,
    height: 60,
    borderRadius: '16px',
    bgcolor: 'placeholder.main',
  };

  if (!filename || failed) {
    return (
      <Box
        component="span"
        sx={{
          ...square,
          display: 'grid',
          placeItems: 'center',
          color: 'placeholder.contrastText',
        }}
      >
        <CookingPot />
      </Box>
    );
  }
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

function CookingPot() {
  return (
    <svg
      aria-hidden="true"
      width="28"
      height="28"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M4 10h16v6a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z" />
      {/* The rim, and two wisps of steam */}
      <path d="M2 10h20M9 6.5c0-1.5 1-1.5 1-3M14 6.5c0-1.5 1-1.5 1-3" />
    </svg>
  );
}
