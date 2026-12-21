import { defineConfig, devices } from '@playwright/test';

// CHROME_PATH lets environments without Playwright's bundled browser use a system Chrome.
const executablePath = process.env.CHROME_PATH;

export default defineConfig({
  testDir: 'e2e',
  use: {
    baseURL: 'http://localhost:5173',
    ...devices['Desktop Chrome'],
    viewport: { width: 1440, height: 900 },
    launchOptions: executablePath ? { executablePath } : {},
  },
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:5173',
    reuseExistingServer: true,
  },
});
