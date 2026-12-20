import { defineConfig, devices } from "@playwright/test";

/**
 * Run with `npm run test:e2e`, which starts a fresh seeded copy of the app.
 * The address is fixed on purpose: the tests add tickets and work records that
 * cannot be deleted, so they must never run against a real installation.
 */
export default defineConfig({
  testDir: "./e2e",
  // The tests share one database and build on the seeded data.
  workers: 1,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: "http://127.0.0.1:3917",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "setup", testMatch: /auth\.setup\.ts/ },
    // Phone first (SPEC.md principles): every test runs on a phone-sized screen.
    { name: "phone", use: { ...devices["Pixel 7"] }, dependencies: ["setup"] },
  ],
});
