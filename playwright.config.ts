import process from 'node:process'
import { defineConfig, devices } from '@playwright/test'

/**
 * Playwright smoke suite (issue #178).
 *
 * Strategy: every `/api/v1/**` request is intercepted and answered from the
 * in-repo fixtures in `e2e/support/backend.ts` — the suite is fully offline and
 * deterministic and NEVER talks to (let alone writes to) the shared backend.
 * The app under test is the Vite dev server on a dedicated port so parallel
 * work on the default dev port (5000) cannot collide with it.
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  // Deterministic: no retries masking flake.
  retries: 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  timeout: 60_000,
  use: {
    baseURL: 'http://127.0.0.1:5055',
    trace: 'retain-on-failure'
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'pnpm exec vite --host 127.0.0.1 --port 5055',
    url: 'http://127.0.0.1:5055',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000
  }
})
