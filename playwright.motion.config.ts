import { defineConfig } from "@playwright/test";

// Isolated component/network fixture; no app server, environment files or database.
export default defineConfig({
  testDir: "./tests/browser",
  testMatch: "fruity-motion.spec.ts",
  workers: 1,
  reporter: "list",
  use: {
    offline: true,
    serviceWorkers: "block",
    browserName: "chromium",
    headless: true,
  },
});
