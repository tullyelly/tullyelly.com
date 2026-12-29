import "./lib/dns-polyfill.js";
import { defineConfig, devices } from "@playwright/test";
import { connectedSpecs } from "./scripts/browser-projects";
import { loadTarget } from "./scripts/e2e-target.mjs";

const effectiveDatabaseUrl = loadTarget(process.env);
if (!effectiveDatabaseUrl) throw new Error("Missing E2E test target.");
const prepared =
  process.env.npm_lifecycle_event === "test:e2e" &&
  process.env.npm_config_ignore_scripts !== "true";

const sanitizedEnv = {
  ...process.env,
  PLAYWRIGHT: "true",
  DATABASE_URL: effectiveDatabaseUrl,
  TEST_DATABASE_URL: effectiveDatabaseUrl,
  NEON_HTTP_URL: "",
  NEON_WS_PROXY: "",
  NEON_PROXY: "",
  NEON_HOST: "",
  NEON_REGION: "",
};

process.env.PLAYWRIGHT = sanitizedEnv.PLAYWRIGHT;
process.env.DATABASE_URL = sanitizedEnv.DATABASE_URL;
process.env.TEST_DATABASE_URL = sanitizedEnv.TEST_DATABASE_URL;
process.env.NEON_HTTP_URL = sanitizedEnv.NEON_HTTP_URL;
process.env.NEON_WS_PROXY = sanitizedEnv.NEON_WS_PROXY;
process.env.NEON_PROXY = sanitizedEnv.NEON_PROXY;
process.env.NEON_HOST = sanitizedEnv.NEON_HOST;
process.env.NEON_REGION = sanitizedEnv.NEON_REGION;

const webServerEnv = {
  ...sanitizedEnv,
  NODE_ENV: "test",
  NEXT_E2E: "1",
  E2E: "1",
  SHOW_FLOWERS: "true",
  BREADCRUMBS: "true",
  NEXT_PUBLIC_E2E_MODE: "1",
  NEXT_PUBLIC_SITE_URL: "http://127.0.0.1:4321",
  NEXT_PUBLIC_ANALYTICS_ENABLED: "1",
  NEXT_PUBLIC_TEST_MODE: "1",
  NEXT_PUBLIC_FEATURE_BREADCRUMBS_V1: "true",
  TEST_MODE: "1",
  E2E_MODE: "1",
  NEXT_PUBLIC_E2E_STABLE: "true",
  AUTH_SECRET: "test-secret",
  DISABLE_SENTRY: "1",
  NEXTAUTH_URL: "http://127.0.0.1:4321",
  HOST: "127.0.0.1",
  HOSTNAME: "127.0.0.1",
  PORT: "4321",
};

export default defineConfig({
  testDir: ".",
  ...connectedSpecs,
  reporter: [["html", { open: "never" }], ["list"]],
  retries: 1,
  use: {
    baseURL: "http://127.0.0.1:4321",
    actionTimeout: 10_000,
    navigationTimeout: 15_000,
    trace: "on-first-retry",
    deviceScaleFactor: 1,
    // Prefer desktop viewport to avoid responsive header collapse in tables
    viewport: { width: 1280, height: 900 },
    colorScheme: "light",
    locale: "en-US",
    timezoneId: "America/Chicago",
    // Treat data-testid as first-class for stable hooks
    testIdAttribute: "data-testid",
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1280, height: 900 },
        colorScheme: "light",
        locale: "en-US",
        timezoneId: "America/Chicago",
        ...(process.env.PLAYWRIGHT_USE_SYSTEM_CHROME === "1"
          ? {
              channel: undefined,
              executablePath:
                process.env.PLAYWRIGHT_CHROME_PATH ||
                "/usr/bin/chromium-browser",
            }
          : {}),
      },
    },
    {
      name: "mobi",
      use: {
        ...devices["Pixel 5"],
        baseURL: "http://127.0.0.1:4321",
        isMobile: true,
        hasTouch: true,
        // Belt-and-suspenders: lock the viewport so CI UA changes do not widen layout.
        viewport: { width: 390, height: 844 },
      },
    },
  ],
  webServer: {
    command: `E2E=1 NODE_ENV=test NEXT_E2E=1 PORT=4321 npm run ${prepared ? "start:e2e:prepared" : "start:e2e"}`,
    url: "http://127.0.0.1:4321",
    reuseExistingServer: true,
    timeout: 120_000,
    // Inherit sanitized env so the server sees .env.test alongside CI overrides.
    env: webServerEnv,
  },
});
