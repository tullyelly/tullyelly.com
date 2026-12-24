import { test, expect, type Page } from "@playwright/test";
import path from "node:path";

let script: string;
let css: string;

test.beforeAll(async () => {
  const { build } = await import("vite");
  const { default: tailwind } = await import("@tailwindcss/postcss");
  const result = await build({
    configFile: false,
    css: { postcss: { plugins: [tailwind()] } },
    resolve: { alias: { "@": process.cwd() } },
    esbuild: { jsx: "automatic" },
    define: {
      "process.env.NODE_ENV": JSON.stringify("production"),
      "process.env": "{}",
    },
    build: {
      write: false,
      lib: {
        entry: path.resolve("tests/browser/fixtures/lost.tsx"),
        name: "Lost",
        formats: ["iife"],
      },
    },
  });
  const bundle = Array.isArray(result) ? result[0] : result;
  if (!("output" in bundle)) throw new Error("Missing reading fixture bundle");
  script = bundle.output
    .filter((x) => x.type === "chunk")
    .map((x) => x.code)
    .join("\n");
  css = bundle.output
    .flatMap((x) =>
      x.type === "asset" && x.fileName.endsWith(".css")
        ? [String(x.source)]
        : [],
    )
    .join("\n");
});

async function mount(page: Page, hash = "", delayImages = false) {
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.hostname !== "lost.test") return route.abort();
    const resource =
      url.pathname === "/_next/image"
        ? url.searchParams.get("url")!
        : url.pathname;
    if (resource.startsWith("/images/") || resource.startsWith("/fonts/")) {
      if (delayImages && resource.startsWith("/images/"))
        await new Promise((resolve) => setTimeout(resolve, 500));
      return route.fulfill({ path: path.resolve("public", `.${resource}`) });
    }
    return route.fulfill({
      contentType: "text/html",
      body: `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>lost. for nikkigirl</title><style>${css}
      @font-face{font-family:Inter;src:url('/fonts/inter/inter-latin-wght-normal.woff2')}@font-face{font-family:Inter;src:url('/fonts/inter/inter-latin-wght-italic.woff2');font-style:italic}
      @font-face{font-family:JBMono;src:url('/fonts/jetbrains-mono/jetbrains-mono-latin-wght-normal.woff2')}
      :root{--font-inter:Inter,sans-serif;--font-jbmono:JBMono,monospace}body{margin:0;background:var(--surface-page)}main{max-width:72rem;margin:auto;padding:24px;background:var(--surface-card)}</style><main id="root"></main><script>${script}</script></html>`,
    });
  });
  await page.goto(`http://lost.test/unclejimmy/lost${hash}`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

test("phone reading preserves the full concert frame, source order and reverse scroll", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mount(page);
  const photo = page.getByAltText(/Noah, Dad and Bonnibel in matching green/);
  await photo.scrollIntoViewIfNeeded();
  await expect(photo).toBeVisible();
  await expect
    .poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);
  const box = await photo.boundingBox();
  expect(box!.width / box!.height).toBeCloseTo(1920 / 1446, 2);
  expect(await photo.evaluate((el) => getComputedStyle(el).objectFit)).toBe(
    "contain",
  );
  await page.screenshot({ path: testInfo.outputPath("milwaukee-mobile.png") });
  await page.screenshot({
    path: testInfo.outputPath("passage-mobile.png"),
    fullPage: true,
  });
  await page
    .getByRole("heading", { name: "Rent Free", exact: true })
    .scrollIntoViewIfNeeded();
  await page.mouse.wheel(0, -100000);
  await expect(
    page.getByRole("heading", { name: "Noahkopia", exact: true }),
  ).toBeInViewport();
  await expect(
    page.locator("article button, article nav, article iframe, article a"),
  ).toHaveCount(0);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("narrow, desktop and motion-off readers retain the same acts and accents", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await mount(page);
  for (const width of [320, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(page.locator("h2")).toHaveText(["Noahkopia", "Rent Free"]);
    const marks = page.locator('article header span[aria-hidden="true"]');
    await expect(marks).toHaveCount(2);
    await expect(marks.nth(0)).toHaveCSS("background-color", "rgb(0, 255, 0)");
    await expect(marks.nth(1)).toHaveCSS("background-color", "rgb(0, 0, 255)");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
});

test("named anchors survive reload, Back and Forward without a reading controller", async ({
  page,
}) => {
  await mount(page, "#act-v-rent-free");
  // The fixture mounts the server-renderable reading in the browser; apply the
  // initial native fragment after that mount. App Router emits this text in HTML.
  await page.evaluate(() =>
    document.getElementById(location.hash.slice(1))?.scrollIntoView(),
  );
  await expect(page.locator("#act-v-rent-free")).toBeInViewport();
  await page.evaluate(() => {
    location.hash = "act-iv-noahkopia";
  });
  await expect(page.locator("#act-iv-noahkopia")).toBeInViewport();
  await page.goBack();
  await expect(page).toHaveURL(/#act-v-rent-free$/);
  await page.goForward();
  await expect(page).toHaveURL(/#act-iv-noahkopia$/);
  await page.reload();
  await page.evaluate(() =>
    document.getElementById(location.hash.slice(1))?.scrollIntoView(),
  );
  await expect(page.locator("#act-iv-noahkopia")).toBeInViewport();
});

test("slow photos reserve space and enlarged type reflows", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 900 });
  await mount(page, "", true);
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "32px";
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  const photo = page.getByAltText(/Noah, Dad and Bonnibel in matching green/);
  const before = await photo.boundingBox();
  await photo.scrollIntoViewIfNeeded();
  await expect
    .poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);
  const after = await photo.boundingBox();
  expect(after!.height).toBeCloseTo(before!.height, 1);
});
