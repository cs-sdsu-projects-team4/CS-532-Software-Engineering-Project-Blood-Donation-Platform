import { defineConfig, devices } from "@playwright/test";

// End-to-end tests drive the real built React app in a real browser. The
// backend is not required: each spec intercepts /api/** calls with Playwright
// route mocks, so the tests are deterministic and runnable in CI without a DB.
//
// First-time setup (downloads the browser): npx playwright install chromium
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: "http://localhost:5173",
    trace: "on-first-retry",
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
  ],
  // Boot the Vite dev server for the duration of the run.
  webServer: {
    command: "npm run dev",
    url: "http://localhost:5173",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
