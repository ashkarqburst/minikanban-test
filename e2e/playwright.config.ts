import { defineConfig, devices } from '@playwright/test';
import path from 'path';
import { resolveBrowser } from './support/browser';
import { prepareDatabase } from './support/database';
import { AUTH_FILE } from './support/paths';

const baseURL = process.env.E2E_BASE_URL ?? 'http://localhost:3000';
const apiURL = process.env.E2E_API_URL ?? 'http://localhost:8000';
const backendDir = path.resolve(__dirname, '../backend');
const frontendDir = path.resolve(__dirname, '../frontend');
const isCI = !!process.env.CI;
const python = process.env.PYTHON ?? 'python';
const apiPort = new URL(apiURL).port || '8000';
const webPort = new URL(baseURL).port || '3000';

// Sets DATABASE_URL to a temporary SQLite file when PostgreSQL is not reachable (see support/database.ts).
prepareDatabase(apiURL);

// Playwright's own Chromium when installed, otherwise the Chrome already on the machine (see support/browser.js).
const browser = resolveBrowser();
if (!process.env.E2E_BROWSER_LOGGED) {
  process.env.E2E_BROWSER_LOGGED = '1';
  console.log('[e2e] Browser: ' + browser.description);
}

export default defineConfig({
  testDir: './tests',
  globalSetup: './support/global-setup.ts',
  // The board is shared state, so run one test at a time.
  fullyParallel: false,
  workers: 1,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  reporter: isCI ? [['list'], ['html', { open: 'never' }]] : [['list']],
  use: {
    baseURL,
    launchOptions: browser.launchOptions,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'setup', testMatch: /auth\.setup\.ts/ },
    {
      name: 'chromium',
      testIgnore: /auth\.setup\.ts/,
      use: { ...devices['Desktop Chrome'], storageState: AUTH_FILE },
      dependencies: ['setup'],
    },
  ],
  // Reuses servers that are already running (for example `docker compose up`).
  // When it has to start the backend it uses DATABASE_URL, or a temporary SQLite file if PostgreSQL is not reachable.
  webServer: [
    {
      command: `${python} -m uvicorn app.main:app --port ${apiPort}`,
      cwd: backendDir,
      url: `${apiURL}/api/health`,
      reuseExistingServer: !isCI,
      timeout: 60_000,
    },
    {
      command: 'npm start',
      cwd: frontendDir,
      url: baseURL,
      reuseExistingServer: !isCI,
      timeout: 180_000,
      env: {
        BROWSER: 'none',
        PORT: webPort,
        REACT_APP_API_URL: apiURL,
      },
    },
  ],
});
