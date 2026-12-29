import { copyFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { describe, expect, it, onTestFinished } from 'vitest';
import { openDatabase } from '../database.ts';

const CREATE_A = 'CREATE TABLE a (id INTEGER) STRICT;';
const CREATE_B = 'CREATE TABLE b (id INTEGER) STRICT;';

function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'recipe-app-'));
  onTestFinished(() => rmSync(dir, { recursive: true }));
  return dir;
}

function migrationsDir(files: Record<string, string>): string {
  const dir = tempDir();
  for (const [name, sql] of Object.entries(files)) {
    writeFileSync(join(dir, name), sql);
  }
  return dir;
}

function open(path: string, migrations?: string): DatabaseSync {
  const db = openDatabase(path, migrations);
  onTestFinished(() => {
    if (db.isOpen) db.close();
  });
  return db;
}

function version(db: DatabaseSync): unknown {
  return db.prepare('PRAGMA user_version').get()?.user_version;
}

function tables(db: DatabaseSync): unknown[] {
  return db
    .prepare(
      // Leaves out SQLite's own tables, such as sqlite_sequence
      "SELECT name FROM sqlite_schema WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
    )
    .all()
    .map(({ name }) => name);
}

function insertRecipe(db: DatabaseSync): void {
  db.exec(`
    INSERT INTO recipe (id, title, created_at, updated_at)
      VALUES (1, 'Soup', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z');
    INSERT INTO ingredient (recipe_id, position, original_text, name)
      VALUES (1, 0, 'salt', 'salt');
    INSERT INTO step (recipe_id, position, text) VALUES (1, 0, 'Boil');
  `);
}

/** Adds a recipe, letting SQLite choose its id. */
function insertWithNextId(db: DatabaseSync): void {
  db.exec(
    "INSERT INTO recipe (title, created_at, updated_at) VALUES ('Bread', '', '')",
  );
}

describe('the recipe schema', () => {
  it('is created in a new database', () => {
    const db = open(':memory:');

    expect(tables(db)).toEqual([
      'ingredient',
      'recipe',
      'recipe_tag',
      'step',
      'tag',
    ]);
    expect(version(db)).toBe(3);
  });

  it('keeps its data when reopened, creating missing folders', () => {
    const path = join(tempDir(), 'new', 'folder', 'recipes.db');
    const first = open(path);
    insertRecipe(first);
    first.close();

    const second = open(path);
    expect(second.prepare('SELECT title FROM recipe').all()).toEqual([
      { title: 'Soup' },
    ]);
    expect(version(second)).toBe(3);
  });

  it('rejects ingredients and steps without a recipe', () => {
    const db = open(':memory:');

    expect(() =>
      db.exec("INSERT INTO step (recipe_id, position, text) VALUES (9, 0, '')"),
    ).toThrow(/FOREIGN KEY/);
    expect(() =>
      db.exec(
        "INSERT INTO ingredient (recipe_id, position, original_text, name) VALUES (9, 0, '', '')",
      ),
    ).toThrow(/FOREIGN KEY/);
  });

  it('deletes ingredients and steps with their recipe', () => {
    const db = open(':memory:');
    insertRecipe(db);
    db.exec('DELETE FROM recipe');

    expect(db.prepare('SELECT * FROM ingredient').all()).toEqual([]);
    expect(db.prepare('SELECT * FROM step').all()).toEqual([]);
  });

  it('never reuses the id of a deleted recipe', () => {
    const db = open(':memory:');
    insertRecipe(db);
    db.exec('DELETE FROM recipe');
    insertWithNextId(db);

    expect(db.prepare('SELECT id FROM recipe').all()).toEqual([{ id: 2 }]);
  });
});

describe('upgrading a version 1 database', () => {
  /** Creates a version 1 database, fills it in, and returns its path. */
  function versionOne(fill: (db: DatabaseSync) => void): string {
    const migrations = tempDir();
    const first = '001-recipes.sql';
    copyFileSync(
      join(import.meta.dirname, '..', 'migrations', first),
      join(migrations, first),
    );

    const path = join(tempDir(), 'recipes.db');
    const db = open(path, migrations);
    expect(version(db)).toBe(1);
    fill(db);
    db.close();
    return path;
  }

  function contents(db: DatabaseSync): unknown[] {
    return ['recipe', 'ingredient', 'step'].map((table) =>
      db.prepare(`SELECT * FROM ${table} ORDER BY id`).all(),
    );
  }

  it('keeps every value of every recipe, ingredient and step', () => {
    let before: unknown[] = [];
    const path = versionOne((db) => {
      // Every column has its own value, so that swapped columns would show.
      // The gaps in the ids check that they are copied, not numbered again.
      db.exec(`
        INSERT INTO recipe VALUES
          (3, 'Soup', 4, 10, 20, '2026-01-01T00:00:00.000Z', '2026-01-02T00:00:00.000Z'),
          (7, 'Bread', NULL, NULL, NULL, '2026-01-03T00:00:00.000Z', '2026-01-04T00:00:00.000Z');
        INSERT INTO ingredient VALUES
          (5, 3, 0, ' 200 g  leeks ', 200.5, 'g', 'leeks'),
          (9, 7, 1, 'salt to taste', NULL, NULL, 'salt to taste');
        INSERT INTO step VALUES (4, 3, 0, 'Boil'), (8, 7, 1, 'Bake');
      `);
      before = contents(db);
    });

    const db = open(path);
    expect(version(db)).toBe(3);
    expect(contents(db)).toEqual(before);
  });

  it('still deletes ingredients and steps with their recipe', () => {
    const db = open(versionOne(insertRecipe));
    db.exec('DELETE FROM recipe');

    expect(contents(db)).toEqual([[], [], []]);
  });

  it('never reuses the id of a recipe added before the upgrade', () => {
    const db = open(versionOne(insertRecipe));
    db.exec('DELETE FROM recipe');
    insertWithNextId(db);

    expect(db.prepare('SELECT id FROM recipe').all()).toEqual([{ id: 2 }]);
  });
});

describe('migrations', () => {
  it('applies only the new ones to an existing database', () => {
    const path = join(tempDir(), 'test.db');
    open(path, migrationsDir({ '001-a.sql': CREATE_A })).close();

    // Would fail if 001 ran again, because table a already exists
    const db = open(
      path,
      migrationsDir({ '001-a.sql': CREATE_A, '002-b.sql': CREATE_B }),
    );
    expect(tables(db)).toEqual(['a', 'b']);
    expect(version(db)).toBe(2);
  });

  it('undoes a failed migration but keeps earlier ones', () => {
    const path = join(tempDir(), 'test.db');
    const broken = migrationsDir({
      '001-a.sql': CREATE_A,
      '002-b.sql': `${CREATE_B} NOT SQL;`,
    });
    expect(() => open(path, broken)).toThrow('Migration 002-b.sql failed');

    const db = open(path, migrationsDir({ '001-a.sql': CREATE_A }));
    expect(tables(db)).toEqual(['a']);
    expect(version(db)).toBe(1);
  });

  it('refuses a database newer than the app', () => {
    const path = join(tempDir(), 'test.db');
    open(
      path,
      migrationsDir({ '001-a.sql': CREATE_A, '002-b.sql': CREATE_B }),
    ).close();

    expect(() => open(path, migrationsDir({ '001-a.sql': CREATE_A }))).toThrow(
      'at version 2, but this app only knows up to 1',
    );
  });

  it.each([
    ['a gap', ['001-a.sql', '003-b.sql']],
    ['a duplicate', ['001-a.sql', '001-b.sql']],
    ['a missing number', ['recipes.sql']],
  ])('refuses file names with %s', (_problem, names) => {
    const dir = migrationsDir(
      Object.fromEntries(names.map((name) => [name, ''])),
    );

    expect(() => open(':memory:', dir)).toThrow('Expected a migration');
  });
});
