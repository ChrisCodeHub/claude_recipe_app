import { join } from 'node:path';
import { createApp } from './app.ts';
import { openDatabase } from './database.ts';

const HOST = '127.0.0.1';
const PORT = Number(process.env.PORT || 3000);
const DATABASE_PATH =
  process.env.DATABASE_PATH ||
  join(import.meta.dirname, '..', 'data', 'recipes.db');

const db = openDatabase(DATABASE_PATH);

createApp(db).listen(PORT, HOST, (error) => {
  if (error) throw error;
  console.log(`Recipe API listening on http://${HOST}:${PORT}`);
  console.log(`Using database ${DATABASE_PATH}`);
});
