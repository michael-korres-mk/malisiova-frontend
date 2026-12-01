import { defineConfig, devices } from '@playwright/test'

/**
 * End-to-end tests for Malisiova.
 *
 * Needs the local stack running (see malisiova-backend/README.md):
 *   docker compose up -d                                   (PostgreSQL + Keycloak)
 *   mvn spring-boot:run -Dspring-boot.run.profiles=dev     (API on :8080 with the dev seed data)
 * The frontend dev server is started automatically if it is not already running.
 *
 * Test-user passwords come from the dev Keycloak realm file (E2E_REALM_FILE) or from
 * E2E_PASSWORD_<USERNAME> environment variables. See e2e/support/env.ts.
 *
 * Only UI tests live here (e2e/ui). API behaviour is covered by the backend's Java tests (*IntegrationTests, *Test).
 * Tests are tagged with the requirement IDs they verify, e.g. test('…', { tag: '@SCH-RES-001' }, …);
 * the requirements live in the malisiova-docs repository.
 */
export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1, // tests share one dev database
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: process.env.E2E_APP_URL ?? 'http://localhost:5173',
    locale: 'el-GR',
    timezoneId: 'Europe/Athens',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'setup', testMatch: /ui\/auth\.setup\.ts/ },
    {
      name: 'ui',
      testMatch: /ui\/.*\.spec\.ts/,
      dependencies: ['setup'],
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } },
    },
  ],
  webServer: {
    command: 'npm run dev -- --port 5173 --strictPort',
    url: 'http://localhost:5173',
    reuseExistingServer: true,
    timeout: 60_000,
  },
})
