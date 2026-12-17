import { defineConfig, devices } from '@playwright/test'

const port = Number(process.env.E2E_PORT ?? 4010)
const real = process.env.E2E_REAL === '1'
const baseURL = process.env.E2E_BASE_URL ?? `http://localhost:${port}`
const external = process.env.E2E_BASE_URL !== undefined

export default defineConfig({
  testDir: 'resources/e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  timeout: 120_000,
  expect: { timeout: real ? 20_000 : 8_000 },
  use: {
    baseURL,
    trace: 'retain-on-failure',
    locale: 'en-US',
    viewport: { width: 1440, height: 900 },
    launchOptions: process.env.E2E_CHROMIUM ? { executablePath: process.env.E2E_CHROMIUM, args: ['--no-sandbox'] } : {},
  },
  projects: [
    { name: 'setup', testMatch: /00-setup\.spec\.ts/, use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    {
      name: 'chromium',
      dependencies: ['setup'],
      testIgnore: /00-setup\.spec\.ts/,
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 }, storageState: 'resources/e2e/.auth/admin.json' },
    },
  ],
  webServer: external
    ? undefined
    : real
    ? {
        command: 'node scripts/real-server.ts',
        env: { E2E_PORT: String(port) },
        url: `http://localhost:${port}/login`,
        reuseExistingServer: process.env.E2E_REUSE === '1',
        timeout: 180_000,
        stdout: 'pipe',
        stderr: 'pipe',
      }
    : {
        command: 'node resources/mock/server.ts',
        env: { PORT: String(port) },
        url: `http://localhost:${port}/api/v1/setup`,
        reuseExistingServer: false,
        timeout: 30_000,
      },
})
