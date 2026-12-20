import { defineConfig } from "@playwright/test";

/** Loads the built extension (extension/dist-test) in Chromium and runs it on the saved listings in test-data/listings. */
export default defineConfig({
  testDir: "tests/extension",
  timeout: 45_000,
  workers: 1,
  reporter: [["list"]],
  use: { trace: "retain-on-failure" },
});
