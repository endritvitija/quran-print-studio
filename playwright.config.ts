import { defineConfig, devices } from '@playwright/test';

const port = Number(process.env.PORT || 3000);
const baseURL = process.env.PLAYWRIGHT_TEST_BASE_URL || `http://127.0.0.1:${port}`;
const local = ['127.0.0.1', 'localhost'].includes(new URL(baseURL).hostname);

export default defineConfig({
  testDir: './tests/integration',
  timeout: 90000,
  expect: { timeout: 30000 },
  workers: 1,
  reporter: 'list',
  use: { baseURL, trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: devices['Desktop Chrome'] }],
  webServer: local
    ? {
        command: `yarn ${process.env.CI ? 'start' : 'dev'} -p ${port}`,
        url: new URL('/print-studio', baseURL).href,
        reuseExistingServer: !process.env.CI,
        timeout: 120000,
      }
    : undefined,
});
