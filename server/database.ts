import { mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const MIGRATIONS_DIR = join(import.meta.dirname, 'migrations');

/**
 * Opens the database, creating it if needed, and brings its schema up to date.
 * Pass ':memory:' for a temporary database.
 */
export function openDatabase(
  path: string,
  migrationsDir = MIGRATIONS_DIR,
): DatabaseSync {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });

  const db = new DatabaseSync(path);
  // SQLite's own lower() only changes A to Z, not letters such as É
  db.function('lower_unicode', { deterministic: true }, (text) =>
    String(text).toLowerCase(),
  );
  try {
    migrate(db, migrationsDir);
  } catch (error) {
    db.close();
    throw error;
  }
  return db;
}

/** Runs the callback in a transaction, undoing all its changes if it throws. */
export function transaction<T>(db: DatabaseSync, run: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = run();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    // SQLite has already rolled back after some errors, such as a full disk
    if (db.isTransaction) db.exec('ROLLBACK');
    throw error;
  }
}

/** Applies each migration newer than the database's user_version, in order. */
function migrate(db: DatabaseSync, dir: string): void {
  const files = listMigrations(dir);
  const current = schemaVersion(db);

  if (current > files.length) {
    throw new Error(
      `The database is at version ${current}, but this app only knows up to ${files.length}. Update the app.`,
    );
  }

  for (const [index, file] of files.entries()) {
    const version = index + 1;
    if (version <= current) continue;

    const sql = readFileSync(join(dir, file), 'utf8');
    try {
      // One transaction, so a failure leaves both schema and version unchanged
      transaction(db, () => {
        db.exec(sql);
        db.exec(`PRAGMA user_version = ${version}`);
      });
    } catch (error) {
      throw new Error(`Migration ${file} failed`, { cause: error });
    }
  }
}

/** Lists migration files, which must be numbered 001, 002 and so on. */
function listMigrations(dir: string): string[] {
  const files = readdirSync(dir)
    .filter((file) => file.endsWith('.sql'))
    .sort();

  for (const [index, file] of files.entries()) {
    const prefix = `${String(index + 1).padStart(3, '0')}-`;
    if (!file.startsWith(prefix)) {
      throw new Error(`Expected a migration starting ${prefix}, found ${file}`);
    }
  }
  return files;
}

function schemaVersion(db: DatabaseSync): number {
  return Number(db.prepare('PRAGMA user_version').get()?.user_version);
}
