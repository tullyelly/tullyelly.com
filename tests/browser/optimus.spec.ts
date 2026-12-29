import { fixtureOptions } from "./fixture-options";
import { test, expect } from "@playwright/test";
import path from "node:path";

let script: string, css: string;
test.beforeAll(async () => {
  const { build } = await import("vite");
  const result = await build({
    ...fixtureOptions,
    css: { postcss: { plugins: [] } },
    resolve: {
      alias: {
        // Vite 8 wraps the CommonJS next/image default twice. Use the same Image via its named export.
        "next/image": path.resolve("tests/browser/fixtures/next-image.ts"),
        "@/lib/cn": path.resolve("app/lib/cn.ts"),
        "@": process.cwd(),
        "@ui": path.resolve("components/ui"),
      },
    },
    esbuild: { jsx: "automatic" },
    define: {
      "process.env.NODE_ENV": JSON.stringify("production"),
      "process.env": "{}",
    },
    build: {
      write: false,
      lib: {
        entry: path.resolve("tests/browser/fixtures/optimus.tsx"),
        name: "Optimus",
        formats: ["iife"],
      },
    },
  });
  const bundle = Array.isArray(result) ? result[0] : result;
  if (!("output" in bundle)) throw Error("Missing fixture");
  script = bundle.output
    .flatMap((item) => (item.type === "chunk" ? [item.code] : []))
    .join("\n");
  css = bundle.output
    .flatMap((item) => (item.type === "asset" ? [String(item.source)] : []))
    .join("\n");
});
for (const width of [390, 1440]) {
  test(
    "logical image URLs, keyboard and gallery resume at " + width,
    async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.route("**/*", (route) => {
        const url = new URL(route.request().url());
        if (url.pathname === "/")
          return route.fulfill({
            contentType: "text/html",
            body: '<!doctype html><div id="root"></div>',
          });
        const src = decodeURIComponent(
          url.searchParams.get("url") ?? url.pathname,
        );
        if (!/^\/images\/optimus\/mixed\/nested\/photo (2|10)\.webp$/.test(src))
          return route.abort();
        return route.fulfill({
          path: "public/images/optimus/bonnie/dependabots.webp",
          contentType: "image/webp",
        });
      });
      await page.goto("https://fixture.invalid/");
      await page.addStyleTag({ content: css });
      await page.addScriptTag({ content: script });
      const inline = page.getByRole("button", { name: "Open image: Photo 2" });
      await expect(inline.locator("img")).toHaveAttribute("width", "1536");
      await expect
        .poll(() =>
          inline
            .locator("img")
            .evaluate((img) => (img as HTMLImageElement).naturalWidth),
        )
        .toBe(1536);
      await inline.press("Enter");
      const dialog = page.getByRole("dialog");
      await expect(dialog.getByRole("img", { name: "Photo 2" })).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(inline).toBeFocused();
      const trigger = page.getByRole("button", {
        name: "Open Mixed: 2 photos",
      });
      await trigger.press("Enter");
      const current = dialog.locator(".yarl__slide_current img").first();
      await expect(current).toHaveAttribute("alt", "Photo 2");
      await page.keyboard.press("ArrowRight");
      await expect(current).toHaveAttribute("alt", "Photo 10");
      await page.keyboard.press("Escape");
      await expect(trigger).toBeFocused();
      await trigger.press("Enter");
      await expect(current).toHaveAttribute("alt", "Photo 10");
    },
  );
}
