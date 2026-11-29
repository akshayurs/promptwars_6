import { defineConfig, devices } from "@playwright/test";

process.env.TZ = "UTC";

const PORT = 3100;
const BASE_URL = `http://127.0.0.1:${PORT}`;

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: true,
  retries: 0,
  outputDir: "test-results/playwright",
  reporter: process.env.CI
    ? [
        ["github"],
        ["junit", { outputFile: "test-results/e2e-junit.xml" }],
        ["html", { open: "never" }],
      ]
    : [["list"], ["html", { open: "never" }]],
  use: { baseURL: BASE_URL, timezoneId: "UTC", trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
    // Other engines run in CI (browsers installed there); locally set E2E_ALL_BROWSERS=1 after
    // `npx playwright install firefox`.
    ...(process.env.CI || process.env.E2E_ALL_BROWSERS
      ? [{ name: "firefox", use: { ...devices["Desktop Firefox"] } }]
      : []),
  ],
  webServer: {
    command: `npm run build && npx next start -p ${PORT}`,
    url: BASE_URL,
    reuseExistingServer: false,
    timeout: 180_000,
    env: {
      GEMINI_API_KEY: "e2e-test-key-not-used-because-network-is-intercepted",
      // Lets the security specs give each request its own rate-limit bucket via X-Forwarded-For.
      TRUST_PROXY_HEADERS: "true",
    },
  },
});
