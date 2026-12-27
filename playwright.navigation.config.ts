import { defineConfig } from "@playwright/test";

// Only bundled, routed fixtures. No app server, global setup or seed.
export default defineConfig({
  webServer: undefined,
  testDir: "./tests/browser",
  // Isolate Vite and Tailwind module caches between fixture bundles.
  projects: [
    "lost",
    "facelift",
    "chart-sizing",
    "reading-return",
    "optimus",
  ].map((name) => ({ name, testMatch: name + ".spec.ts" })),
  workers: 1,
  reporter: "list",
  use: {
    browserName:
      process.env.ENGINE === "firefox"
        ? "firefox"
        : process.env.ENGINE === "webkit"
          ? "webkit"
          : "chromium",
    launchOptions: {
      executablePath:
        process.env.BROWSER_PATH ?? process.env.PLAYWRIGHT_CHROME_PATH,
    },
  },
});
