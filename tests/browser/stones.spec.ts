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
  html = `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/fonts.css"><style>${tokens}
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
    const stories: Record<string, string> = {
      "/shaolin/the-lazer": "<h2 id=release-section-2>BOX-17-HEISMAN</h2>",
      "/unclejimmy/lost": "<h2 id=act-iii-x-man>X-MAN</h2>",
      "/cardattack/tcdb-trades/1152101": "<h2>Trade 1152101</h2>",
    };
    if (stories[url.pathname])
      return route.fulfill({
        contentType: "text/html",
        body: stories[url.pathname],
      });
    // Match Next's extracted local-font CSS. Inline @font-face can send the
    // document URL as the font referrer even under no-referrer in Chromium.
    if (url.pathname === "/fonts.css")
      return route.fulfill({
        contentType: "text/css",
        body: `
 @font-face{font-family:Inter;src:url(/inter.woff2);font-weight:100 900}
 @font-face{font-family:Mono;src:url(/mono.woff2);font-weight:100 800}`,
      });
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
    return route.fulfill({
      contentType: "text/html",
      body: url.pathname.startsWith("/s/")
        ? html.replace(
            "<!doctype html>",
            '<!doctype html><meta name="referrer" content="no-referrer">',
          )
        : html,
      headers: url.pathname.startsWith("/s/")
        ? { "Referrer-Policy": "no-referrer" }
        : {},
    });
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
}, info) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await mount(page);
  const art = page.locator("img").locator("..");
  const label = page.getByText("BOX-17-HEISMAN");
  const before = await label.boundingBox();
  await art.evaluate(async (el) =>
    Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished)),
  );
  await art.hover({ position: { x: 90, y: 130 } });
  const sweep = () =>
    art.evaluate((el) => el.style.getPropertyValue("--sweep"));
  await expect.poll(sweep).not.toBe("");
  const initial = await sweep();
  await art.hover({ position: { x: 190, y: 220 } });
  await expect.poll(sweep).not.toBe(initial);
  await art.evaluate(async (el) =>
    Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished)),
  );
  expect(await label.boundingBox()).toEqual(before);
  await expect
    .poll(() => page.evaluate(() => document.getAnimations().length))
    .toBe(0);
  await page.screenshot({ path: info.outputPath("sweep.jpg"), quality: 92 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.screenshot({ path: info.outputPath("still.jpg"), quality: 92 });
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

for (const width of [390, 1280]) {
  test.describe("recipient at " + width, () => {
    test.use({
      viewport: { width, height: width === 390 ? 844 : 900 },
      hasTouch: width === 390,
    });
    for (const [mode, href, title] of [
      ["lazer", "/shaolin/the-lazer#release-section-2", "BOX-17-HEISMAN"],
      ["lost", "/unclejimmy/lost?thread=play#act-iii-x-man", "X-MAN"],
      ["trade", "/cardattack/tcdb-trades/1152101", "Trade 1152101"],
    ]) {
      test(
        mode + " opens from both faces and returns",
        async ({ page }, info) => {
          await mount(page, mode);
          const story = page.getByRole("link", { name: "Read the story" });
          const flip = page.getByRole("button");
          const note = page.getByRole("region", { name: "Dedication" });
          const image = page.locator("img");
          const source = page.url();
          for (const back of [false, true]) {
            await expect(flip).toHaveAccessibleName("Flip card");
            await expect(note).toHaveCount(0);
            await image.evaluate((el) => (el as HTMLImageElement).decode());
            await expect(story).toBeInViewport({ ratio: 1 });
            const original = await story.boundingBox();
            if (width !== 390) await flip.focus();
            if (back) {
              if (width === 390) await flip.tap();
              else await page.keyboard.press("Enter");
              await expect(flip).toHaveAccessibleName("See front");
              const moved = await story.boundingBox();
              expect(moved?.x).toEqual(original?.x);
              expect(moved?.y).toBeCloseTo(original!.y, 1);
              await expect(flip).toBeFocused();
              await expect(image).toHaveCount(0);
              await expect(note).toBeVisible();
              if (mode === "lazer")
                await expect(note).toContainText("v.2.6.27");
              else await expect(note).not.toContainText("v.2.");
            }
            await expect(story).toHaveAttribute("href", href);
            if (mode === "lazer") {
              await page.evaluate(async () =>
                Promise.all(document.getAnimations().map((a) => a.finished)),
              );
              await page.screenshot({
                path: info.outputPath(back ? "note.jpg" : "front.jpg"),
                quality: 94,
              });
            }
            if (width === 390) await story.tap();
            else {
              await page.keyboard.press("Tab");
              await expect(story).toBeFocused();
              await page.keyboard.press("Enter");
            }
            await expect(page).toHaveURL(origin + href);
            await expect(page.getByRole("heading")).toHaveText(title);
            await page.goBack();
            await expect(page).toHaveURL(source);
            await expect(page.getByRole("article")).toBeVisible();
          }
        },
      );
    }
  });
}
test("reduced motion, missing art and long dedication", async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 844 });
  await mount(page, "missing");
  await expect(page.getByText("Artwork unavailable")).toBeVisible();
  await page.screenshot({ path: info.outputPath("missing.jpg"), quality: 92 });
  const flip = page.getByRole("button");
  await flip.click();
  await expect(page.getByRole("region")).toBeVisible();
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  await flip.click();
  await expect(page.getByText("Artwork unavailable")).toBeVisible();
  await page.goto(origin + "/?long");
  await page.evaluate(() => (document.documentElement.style.fontSize = "200%"));
  await flip.click();
  const note = page.getByRole("region");
  await expect(note).toContainText("v.2.4.20");
  expect(await note.evaluate((el) => el.scrollHeight <= el.clientHeight)).toBe(
    true,
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
  await flip.click();
  await expect(flip).toHaveAccessibleName("Flip card");
});

test("flip transition stays inside the holder", async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mount(page, "lazer");
  await page.addStyleTag({
    content: "article section {animation-play-state: paused !important}",
  });
  await page.getByRole("button", { name: "Flip card" }).click();
  const note = page.getByRole("region", { name: "Dedication" });
  await note.evaluate((el) => {
    const [turn] = el.getAnimations();
    turn.currentTime = Number(turn.effect?.getTiming().duration) / 2;
  });
  await page.screenshot({ path: info.outputPath("turn.jpg"), quality: 92 });
  await note.evaluate((el) =>
    el.getAnimations().forEach((animation) => animation.finish()),
  );
  await expect(page.getByRole("button", { name: "See front" })).toBeFocused();
});
test("no code in storage, telemetry or resource and story referrers", async ({
  page,
}) => {
  const code = "abcd".repeat(8);
  const path = "/s/" + code;
  const events: string[] = [];
  const refs: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/fixture-")) events.push(request.url());
    refs.push(
      request.resourceType() +
        ":" +
        (request.isNavigationRequest() &&
        new URL(request.url()).pathname === path
          ? "gift"
          : request.url()) +
        ":" +
        (request.headers().referer ?? ""),
    );
  });
  await mount(page, "privacy");
  await expect.poll(() => events.length).toBe(2);
  await page.evaluate((p) => {
    history.pushState(null, "", p);
    dispatchEvent(new PopStateEvent("popstate"));
  }, path);
  await page.goto(origin + path);
  await page.reload();
  await expect(page.getByRole("article")).toBeVisible();
  expect(
    await page.evaluate(() => JSON.stringify([localStorage, sessionStorage])),
  ).not.toContain(code);
  await page.getByRole("link", { name: "Read the story" }).click();
  await expect(
    page.getByRole("heading", { name: "BOX-17-HEISMAN" }),
  ).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("article")).toBeVisible();
  expect(refs.join()).not.toContain(code);
  expect(events).toHaveLength(2);
});
