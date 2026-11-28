import { existsSync } from 'node:fs';
import { defineConfig } from '@playwright/test';

const port = process.env.PLAYWRIGHT_DEV_PORT ?? '5178';
const baseURL = `http://127.0.0.1:${port}`;
const systemChromium = '/usr/bin/chromium-browser';

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL,
    headless: true,
    launchOptions: {
      executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE
        ?? (existsSync(systemChromium) ? systemChromium : undefined),
    },
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'npm run dev',
    url: `${baseURL}/api/health`,
    reuseExistingServer: false,
    env: {
      PORT: port,
      GEMINI_API_KEY: '',
    },
  },
});
