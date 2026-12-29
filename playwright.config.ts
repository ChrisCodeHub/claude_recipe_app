import { defineConfig, devices } from '@playwright/test';

// Not the development port, so the tests can run beside the real app
const PORT = '3100';
const URL = `http://127.0.0.1:${PORT}`;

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
    baseURL: URL,
    trace: 'retain-on-failure',
  },
  // Express serves the built page, as it will for real, so that the tests run
  // under Helmet's content policy. Always started fresh, because a running
  // server could be using real recipes.
  webServer: {
    command: 'vite build client && node server/index.ts',
    env: {
      PORT,
      DATABASE_PATH: ':memory:',
      // Playwright empties test-results before each run
      PHOTOS_DIR: 'test-results/photos',
    },
    url: `${URL}/api/health`,
    reuseExistingServer: false,
  },
});
