import { defineConfig, devices } from '@playwright/test';

// CHROME_PATH lets environments without Playwright's bundled browser use a system Chrome.
const executablePath = process.env.CHROME_PATH;
const PORT = 4173;

export default defineConfig({
  testDir: 'e2e',
  // One server and one account are shared, so tests run one at a time.
  workers: 1,
  use: {
    baseURL: `http://localhost:${PORT}`,
    ...devices['Desktop Chrome'],
    viewport: { width: 1440, height: 900 },
    launchOptions: executablePath ? { executablePath } : {},
  },
  webServer: {
    // The production server with a throwaway database, built fresh for each run.
    command: `node e2e/serve.mjs ${PORT}`,
    url: `http://localhost:${PORT}/api/auth/state`,
    reuseExistingServer: false,
    timeout: 180_000,
  },
});
