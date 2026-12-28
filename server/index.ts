import { createApp } from './app.ts';

const HOST = '127.0.0.1';
const PORT = 3000;

createApp().listen(PORT, HOST, (error) => {
  if (error) throw error;
  console.log(`Recipe API listening on http://${HOST}:${PORT}`);
});
