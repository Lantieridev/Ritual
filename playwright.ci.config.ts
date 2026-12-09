import { defineConfig, devices } from '@playwright/test'

/**
 * CI smoke suite: runs against a production build (`next start`) with a
 * placeholder Supabase URL, so it only covers specs that need no backend data
 * (search, demo bar, onboarding, profile, social-login errors). Flows that
 * need a seeded Supabase (login, create show, expense, offline) keep running
 * locally via `npm run test:e2e` / `test:e2e:pwa`.
 */
export default defineConfig({
  testDir: './e2e',
  testMatch: [
    'admin-descubiertos.spec.ts',
    'buscar-mobile.spec.ts',
    'demo-bar-mobile.spec.ts',
    'onboarding.spec.ts',
    'perfil-mobile.spec.ts',
    'social-login.spec.ts',
  ],
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  forbidOnly: true,
  retries: 1,
  workers: 2,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { baseURL: 'http://localhost:3100', trace: 'on-first-retry' },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'Pixel 7', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: 'npm run start -- -p 3100',
    url: 'http://localhost:3100',
    reuseExistingServer: false,
    // Serves the mock-data harness used by admin-descubiertos.spec.ts.
    env: { E2E_HARNESS: '1' },
    timeout: 120_000,
  },
})
