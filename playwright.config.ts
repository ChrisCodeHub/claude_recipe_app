import { defineConfig, devices } from '@playwright/test';

// Not the development ports, so the tests can run beside the real app
const API_PORT = '3100';
const CLIENT_URL = 'http://127.0.0.1:5174';

export default defineConfig({
  testDir: 'tests/e2e',
  // Not .test.ts or .spec.ts, which Vitest would try to run
  testMatch: '**/*.e2e.ts',
  outputDir: 'test-results',
  forbidOnly: true,
  fullyParallel: true,
  reporter: 'list',
  use: {
    ...devices['Desktop Chrome'],
    baseURL: CLIENT_URL,
    trace: 'retain-on-failure',
  },
  // Always started fresh, because a running server could be using real recipes
  webServer: [
    {
      command: 'node server/index.ts',
      env: { PORT: API_PORT, DATABASE_PATH: ':memory:' },
      url: `http://127.0.0.1:${API_PORT}/api/health`,
      reuseExistingServer: false,
    },
    {
      command: 'vite client --port 5174',
      // Vite allows one dev server per cache folder, so the tests use their own.
      // Don't use --bypass-lock instead: it makes Vite rebuild the shared cache
      // while the real dev server is using it. The path is relative to client/.
      env: { API_PORT, VITE_CACHE_DIR: '../node_modules/.vite-e2e' },
      url: CLIENT_URL,
      reuseExistingServer: false,
    },
  ],
});
