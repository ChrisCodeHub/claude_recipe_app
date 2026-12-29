import { join, resolve } from 'node:path';
import { createApp } from './app.ts';
import { openDatabase } from './database.ts';

const HOST = '127.0.0.1';
const PORT = Number(process.env.PORT || 3000);
const DATABASE_PATH =
  process.env.DATABASE_PATH ||
  join(import.meta.dirname, '..', 'data', 'recipes.db');

const PHOTOS_DIR = resolve(
  process.env.PHOTOS_DIR || join(import.meta.dirname, '..', 'data', 'photos'),
);

const CLIENT_DIR = join(import.meta.dirname, '..', 'client', 'dist');

const db = openDatabase(DATABASE_PATH);

createApp(db, PHOTOS_DIR, CLIENT_DIR).listen(PORT, HOST, (error) => {
  if (error) throw error;
  console.log(`Recipe app listening on http://${HOST}:${PORT}`);
  console.log(`Using database ${DATABASE_PATH}`);
  console.log(`Using photos in ${PHOTOS_DIR}`);
});
