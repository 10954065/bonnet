import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests run against a production build on port 3417 (override with E2E_PORT), with Paystack
 * replaced by a local mock (tests/e2e/mock-paystack.mjs). They use the
 * database in DATABASE_URL — point it at a development or test database,
 * never production. Run: npm run build && npm run test:e2e
 */
const PORT = Number(process.env.E2E_PORT ?? 3417);
const baseURL = process.env.E2E_BASE_URL ?? `http://localhost:${PORT}`;
const MOCK_PAYSTACK = "http://127.0.0.1:4545";

export default defineConfig({
  testDir: "tests/e2e",
  globalSetup: "./tests/e2e/global-setup.ts",
  globalTeardown: "./tests/e2e/global-teardown.ts",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 2 : 0,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : [
        {
          command: "node tests/e2e/mock-paystack.mjs",
          // Answers 401 without a key, which Playwright accepts as "ready".
          url: `${MOCK_PAYSTACK}/transaction/verify/health`,
          reuseExistingServer: !process.env.CI,
        },
        {
          command: `npx next start -p ${PORT}`,
          url: baseURL,
          // Never reuse: a different app on this port would make every test meaningless.
          reuseExistingServer: false,
          timeout: 120_000,
          env: {
            PAYSTACK_SECRET_KEY: "sk_test_e2e_mock",
            PAYSTACK_API_BASE: MOCK_PAYSTACK,
            NEXT_PUBLIC_SITE_URL: baseURL,
            // Emails are skipped when Resend isn't configured.
            RESEND_API_KEY: "",
          },
        },
      ],
});
