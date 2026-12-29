import { defineConfig, devices } from '@playwright/test';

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
    baseURL: 'http://127.0.0.1:5173',
    trace: 'retain-on-failure',
  },
  // Servers that are already running are used as they are
  webServer: [
    {
      command: 'node server/index.ts',
      url: 'http://127.0.0.1:3000/api/health',
      reuseExistingServer: true,
    },
    {
      command: 'vite client',
      url: 'http://127.0.0.1:5173',
      reuseExistingServer: true,
    },
  ],
});
