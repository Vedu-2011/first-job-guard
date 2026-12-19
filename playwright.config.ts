import { defineConfig, devices } from "@playwright/test";

const PORT = 3070;

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 30_000,
  fullyParallel: true,
  reporter: [["list"]],
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure" },
  projects: [
    { name: "phone-375", use: { ...devices["Desktop Chrome"], viewport: { width: 375, height: 812 }, isMobile: false, hasTouch: true } },
    { name: "desktop-1440", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
  ],
  // An empty key keeps e2e on the free demo reader, even when .env.local holds a real key (no paid calls from tests).
  webServer: { command: `npx next start -p ${PORT}`, env: { ANTHROPIC_API_KEY: "" }, url: `http://localhost:${PORT}`, reuseExistingServer: true, timeout: 60_000 },
});
