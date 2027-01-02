import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import sharp from "sharp";

const origin = "http://stones.test";
let html: string;
test.beforeAll(async () => {
  const require = createRequire(import.meta.url);
  const { build } = require(
    require.resolve("esbuild", { paths: [require.resolve("tsx")] }),
  ) as typeof import("esbuild");
  const result = await build({
    entryPoints: ["tests/browser/fixtures/stone.tsx"],
    bundle: true,
    write: false,
    outdir: "out",
    jsx: "automatic",
    alias: {
      "@": process.cwd(),
      "next/image": path.resolve("tests/browser/fixtures/next-image.ts"),
    },
    loader: { ".module.css": "local-css" },
    define: { "process.env.NODE_ENV": '"production"', "process.env": "{}" },
  });
  const bundle = (ext: string) =>
    result.outputFiles.find((f) => f.path.endsWith(ext))!.text;
  const tokens = readFileSync("app/globals.css", "utf8").match(
    /:root\s*\{[^}]*\}/,
  )![0];
  html = `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>${tokens}
 @font-face{font-family:Inter;src:url(/inter.woff2);font-weight:100 900}
 @font-face{font-family:Mono;src:url(/mono.woff2);font-weight:100 800}
 :root{--font-inter:Inter,sans-serif;--font-jbmono:Mono,monospace}
 body{margin:0;background:var(--surface-page)}
 main{box-sizing:border-box;min-height:100svh;padding:20px 14px;display:grid;place-items:center}
 ${bundle(".css")}</style><main></main><script>${bundle(".js").replaceAll("</script", "<\\/script")}</script>`;
});

async function mount(page: Page, mode = "") {
  const art = sharp(readFileSync("tests/browser/fixtures/stone-number.svg"));
  if (mode === "portrait") art.resize(100, 800, { fit: "contain" });
  if (mode === "landscape") art.resize(800, 100, { fit: "contain" });
  const body = await art.webp({ quality: 96 }).toBuffer();
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname.endsWith(".woff2"))
      return route.fulfill({
        path: path.resolve(
          "public/fonts/" +
            (url.pathname === "/inter.woff2"
              ? "inter/inter"
              : "jetbrains-mono/jetbrains-mono") +
            "-latin-wght-normal.woff2",
        ),
      });
    if (route.request().resourceType() === "image")
      return mode === "missing"
        ? route.abort()
        : route.fulfill({ contentType: "image/webp", body });
    return route.fulfill({ contentType: "text/html", body: html });
  });
  await page.goto(origin + "/?" + mode);
  await expect(page.getByRole("article")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}
for (const mode of ["portrait", "landscape", "long", "missing"]) {
  test("reserved artwork and narrow layout: " + mode, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 680 });
    await mount(page, mode);
    if (mode === "missing")
      await expect(page.getByText("Artwork unavailable")).toBeVisible();
    else {
      const image = page.getByRole("img");
      await expect(image).toHaveAccessibleName(/gold number 17/);
      await expect(image).toHaveCSS("object-fit", "contain");
      await image.evaluate((e) => (e as HTMLImageElement).decode());
      await expect(image).toHaveAttribute(
        "width",
        mode === "portrait" ? "100" : mode === "landscape" ? "800" : "640",
      );
    }
    await page.evaluate(
      () => (document.documentElement.style.fontSize = "200%"),
    );
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(320);
  });
}

test("one clipped reflection follows the pointer and respects motion changes", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await mount(page);
  const art = page.locator("img").locator("..");
  const label = page.getByText("BOX-17-HEISMAN");
  const before = await label.boundingBox();
  await art.evaluate(async (el) =>
    Promise.all(el.getAnimations().map((a) => a.finished)),
  );
  await art.hover({ position: { x: 90, y: 130 } });
  const sweep = () =>
    art.evaluate((el) => el.style.getPropertyValue("--sweep"));
  await expect.poll(sweep).not.toBe("");
  const initial = await sweep();
  await art.hover({ position: { x: 190, y: 220 } });
  await expect.poll(sweep).not.toBe(initial);
  await art.evaluate(async (el) =>
    Promise.all(el.getAnimations().map((a) => a.finished)),
  );
  expect(await label.boundingBox()).toEqual(before);
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(
    await art.evaluate((el) => getComputedStyle(el, "::after").content),
  ).toBe("none");
});

test("swiping over the image scrolls the page", async ({ browser }) => {
  const page = await browser.newPage({
    hasTouch: true,
    viewport: { width: 390, height: 480 },
    offline: true,
  });
  try {
    await mount(page);
    const session = await page.context().newCDPSession(page);
    await session.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x: 180, y: 320 }],
    });
    await session.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: 180, y: 150 }],
    });
    await session.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
  } finally {
    await page.close();
  }
});
