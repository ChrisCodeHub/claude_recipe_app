import { z } from 'zod';

export const PHOTO_MAX_BYTES = 10 * 1024 * 1024;

export const PHOTO_EXTENSIONS = ['jpg', 'png', 'webp'] as const;
export type PhotoExtension = (typeof PHOTO_EXTENSIONS)[number];

// Only names that the server generates, so a URL can't reach any other file
const photoFilenameSchema = z
  .string()
  .regex(
    new RegExp(
      `^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\\.(${PHOTO_EXTENSIONS.join('|')})$`,
    ),
    'Must be the name of a photo',
  );

/** The filename in a photo's URL. */
export const photoParamsSchema = z.object({ filename: photoFilenameSchema });

/** What the API returns after saving a photo. */
export const savedPhotoSchema = z.object({
  photoFilename: photoFilenameSchema,
});
export type SavedPhoto = z.output<typeof savedPhotoSchema>;
