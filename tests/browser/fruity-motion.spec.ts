import { test, expect } from "@playwright/test";
import path from "node:path";
import { createRequire } from "node:module";
let script: string;
test.beforeAll(async () => {
  const require = createRequire(import.meta.url);
  const { build } = require(
    require.resolve("esbuild", { paths: [require.resolve("tsx")] }),
  ) as typeof import("esbuild");
  const result = await build({
    entryPoints: [path.resolve("tests/browser/fixtures/fruity-motion.tsx")],
    bundle: true,
    write: false,
    format: "iife",
    platform: "browser",
    jsx: "automatic",
    alias: { "@": process.cwd() },
    define: { "process.env.NODE_ENV": '"production"' },
  });
  script = result.outputFiles![0].text;
});
test("reduced motion defers each animated network request until its own activation", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const requested: string[] = [];
  await page.route("http://fixture.test/**", async (route) => {
    if (route.request().url().endsWith(".webp")) {
      requested.push(new URL(route.request().url()).pathname);
      await route.fulfill({
        status: 200,
        contentType: "image/webp",
        body: "fixture",
      });
    } else
      await route.fulfill({
        status: 200,
        contentType: "text/html",
        body: '<div id="root"></div>',
      });
  });
  await page.goto("http://fixture.test/");
  await page.addScriptTag({ content: script });
  await expect(
    page.getByRole("button", { name: "Play animation: First loop" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Play animation: Second loop" }),
  ).toBeVisible();
  expect(requested).toEqual([]);
  await page
    .getByRole("button", { name: "Play animation: First loop" })
    .focus();
  await page.keyboard.press("Enter");
  await expect.poll(() => requested).toEqual(["/first.webp"]);
  await expect(
    page.getByRole("button", { name: "Play animation: Second loop" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Play animation: Second loop" })
    .click();
  await expect.poll(() => requested).toEqual(["/first.webp", "/second.webp"]);
});
test("no-preference readers retain lazy images", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.setContent('<div id="root"></div>');
  await page.addScriptTag({ content: script });
  await expect(page.getByAltText("First loop")).toHaveAttribute(
    "loading",
    "lazy",
  );
  await expect(page.getByRole("button")).toHaveCount(0);
});
