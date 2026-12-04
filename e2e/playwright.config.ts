import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  workers: 1,           // run serially to avoid DB state conflicts
  retries: 1,
  timeout: 60_000,
  expect: {
    timeout: 15_000,
  },
  use: {
    baseURL: 'http://localhost:4000',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    // Grant clipboard permissions for copy-to-clipboard tests
    permissions: ['clipboard-read', 'clipboard-write'],
  },
  webServer: {
    command: 'docker compose up -d --wait',
    port: 4000,
    timeout: 120_000,
    reuseExistingServer: true,
    cwd: '..', // FIX-10: relative to this config dir (e2e/) -> repo root, portable
  },
});
