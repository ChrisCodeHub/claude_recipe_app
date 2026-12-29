import { randomUUID } from 'node:crypto';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { PhotoExtension } from '../shared/photo.ts';

/** Identifies an image from its first bytes, or returns null if unsupported. */
export function photoType(data: Buffer): PhotoExtension | null {
  // Latin-1 has one character per byte, so the bytes can be compared as text
  const start = data.toString('latin1', 0, 12);
  if (start.startsWith('\xff\xd8\xff')) return 'jpg';
  if (start.startsWith('\x89PNG\r\n\x1a\n')) return 'png';
  if (start.startsWith('RIFF') && start.endsWith('WEBP')) return 'webp';
  return null;
}

/** Chooses a new name each time, so browsers never show an old cached photo. */
export function newPhotoFilename(extension: PhotoExtension): string {
  return `${randomUUID()}.${extension}`;
}

export function writePhoto(dir: string, filename: string, data: Buffer): void {
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, filename), data);
}

/**
 * Deletes a photo's file, if there is one. A failure is only logged, because the
 * recipe has already changed and a leftover file does no harm.
 */
export function deletePhoto(dir: string, filename: string | null): void {
  if (filename === null) return;
  try {
    rmSync(join(dir, filename), { force: true });
  } catch (error) {
    console.error(`Couldn't delete the photo ${filename}`, error);
  }
}
