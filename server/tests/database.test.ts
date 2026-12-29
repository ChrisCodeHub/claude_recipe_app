import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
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
      "SELECT name FROM sqlite_schema WHERE type = 'table' ORDER BY name",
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

describe('the recipe schema', () => {
  it('is created in a new database', () => {
    const db = open(':memory:');

    expect(tables(db)).toEqual(['ingredient', 'recipe', 'step']);
    expect(version(db)).toBe(1);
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
    expect(version(second)).toBe(1);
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
