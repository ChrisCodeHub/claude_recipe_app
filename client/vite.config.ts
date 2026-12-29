import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// The browser tests run their own copy of the API on another port
const API_PORT = process.env.API_PORT || '3000';

export default defineConfig({
  plugins: [react()],
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    // Send API calls to Express, so the browser only sees one address. The
    // last slash matters: '/api' would also match our own file, /api.ts
    proxy: { '/api/': `http://127.0.0.1:${API_PORT}` },
  },
});
