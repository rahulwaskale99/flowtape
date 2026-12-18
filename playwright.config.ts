import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: 'tests',
  testMatch: '**/*.spec.ts',
  timeout: 70000,
  expect: { timeout: 16000 },
  workers: 1,
  use: {
    baseURL: process.env.FLOWTAPE_URL || 'http://localhost:4192/',
    channel: process.env.FLOWTAPE_BROWSER || 'chrome',
    viewport: { width: 1440, height: 960 },
  },
  webServer: process.env.FLOWTAPE_URL
    ? undefined
    : {
        command: 'npm run preview -- --port 4192 --strictPort',
        url: 'http://localhost:4192/',
        reuseExistingServer: false,
      },
})
