import { Box } from '@mui/material';
import { useState } from 'react';
import { photoUrl } from './api.ts';

const SIZES = {
  list: {
    pot: 28,
    sx: { flexShrink: 0, width: 60, height: 60, borderRadius: '16px' },
  },
  shelf: {
    pot: 56,
    sx: { width: '100%', aspectRatio: '1', borderRadius: '24px' },
  },
  banner: {
    pot: 96,
    sx: { width: '100%', height: { xs: 220, md: 350 }, borderRadius: '28px' },
  },
};

type Props = {
  filename: string | null;
  /** Where it is shown. */
  size?: keyof typeof SIZES;
};

/**
 * A recipe's photo cropped to fit, or a cooking pot if there is none or it can't be
 * loaded. It has no text description, because the recipe's title is beside it.
 */
export function Thumbnail({ filename, size = 'list' }: Props) {
  const [failed, setFailed] = useState(false);
  const { pot, sx } = SIZES[size];
  const shape = { ...sx, bgcolor: 'placeholder.main' };

  if (!filename || failed) {
    return (
      <Box
        component="span"
        sx={{
          ...shape,
          display: 'grid',
          placeItems: 'center',
          color: 'placeholder.contrastText',
        }}
      >
        <CookingPot size={pot} />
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
      sx={{ ...shape, display: 'block', objectFit: 'cover' }}
    />
  );
}

function CookingPot({ size }: { size: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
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
