import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  // Budget: CI runs the browser tests in 4 shards (see ci.yml); the largest has 9 test runs x 90 s x 2 attempts = 27 min worst case, inside its 40 min job.
  timeout: 90_000,
  workers: process.env.CI ? 1 : undefined,
  retries: process.env.CI ? 1 : 0,
  // 'list' streams each result as it happens, so a cancelled run still shows progress.
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    // Service workers off by default so the offline cache can't leak between steps; e2e/offline.spec.ts turns them on.
    serviceWorkers: 'block',
    baseURL: 'http://localhost:4173',
    // Use a locally installed Chrome when present (CHROME_PATH), else Playwright's own Chromium.
    launchOptions: process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {},
  },
  // Separate output folder: this build points at a fake backend and Google client id
  // (both mocked in the tests), so it must never be the one that gets published.
  webServer: {
    command: 'npx tsc --noEmit && npx vite build --outDir dist-e2e && npx vite preview --outDir dist-e2e --port 4173 --strictPort',
    port: 4173,
    reuseExistingServer: true,
    timeout: 120_000,
    env: { VITE_API_URL: 'https://api.holi.test', VITE_GOOGLE_CLIENT_ID: 'test-client', VITE_E2E: '1' },
  },
  projects: [
    { name: 'phone', use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 }, browserName: 'chromium' } },
    { name: 'desktop', use: { viewport: { width: 1366, height: 768 }, browserName: 'chromium' } },
  ],
});
