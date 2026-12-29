import { navigationProjects } from "./scripts/browser-projects";
import { defineConfig } from "@playwright/test";

// Only bundled, routed fixtures. No app server, global setup or seed.
export default defineConfig({
  webServer: undefined,
  testDir: "./tests/browser",
  // Isolate Vite and Tailwind module caches between fixture bundles.
  projects: navigationProjects,
  workers: 1,
  reporter: "list",
  use: {
    offline: true,
    serviceWorkers: "block",
    browserName:
      process.env.ENGINE === "firefox"
        ? "firefox"
        : process.env.ENGINE === "webkit"
          ? "webkit"
          : "chromium",
    launchOptions: {
      executablePath:
        process.env.BROWSER_PATH ??
        (["firefox", "webkit"].includes(process.env.ENGINE ?? "")
          ? undefined
          : process.env.PLAYWRIGHT_CHROME_PATH),
    },
  },
});
