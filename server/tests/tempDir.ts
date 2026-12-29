import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { onTestFinished } from 'vitest';

/** Creates an empty folder that is deleted when the current test ends. */
export function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'recipe-app-'));
  onTestFinished(() => rmSync(dir, { recursive: true }));
  return dir;
}
