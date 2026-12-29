import { PHOTO_MAX_BYTES } from '../shared/photo.ts';

export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const MAX_SIDE = 1600;
const JPEG_QUALITY = 0.85;

/** A problem with the chosen file, with a message to show the user. */
export class PhotoProblem extends Error {}

/**
 * Shrinks a photo to a reasonable size, as a JPEG. Drawing it again also leaves
 * behind any hidden data, such as the GPS location.
 */
export async function resizePhoto(file: File): Promise<Blob> {
  if (file.size > PHOTO_MAX_BYTES) {
    throw new PhotoProblem('This photo is over 10 MB. Choose a smaller one.');
  }

  const image = await readImage(file);
  // Never enlarged
  const scale = Math.min(1, MAX_SIDE / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));

  const context = canvas.getContext('2d');
  if (!context) throw new Error('This browser can’t resize photos');
  // JPEG has no transparency, and would show it as black
  context.fillStyle = 'white';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('The resized photo couldn’t be created'));
      },
      'image/jpeg',
      JPEG_QUALITY,
    );
  });
}

async function readImage(file: File): Promise<ImageBitmap> {
  if (PHOTO_TYPES.includes(file.type)) {
    try {
      // Turns the photo the right way up, as the camera recorded it
      return await createImageBitmap(file, { imageOrientation: 'from-image' });
    } catch {
      // Not really an image, or damaged
    }
  }
  throw new PhotoProblem(
    'This file can’t be used. Choose a JPEG, PNG or WebP photo.',
  );
}
