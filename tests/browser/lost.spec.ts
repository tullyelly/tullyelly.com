import { resolveStoneDestination } from "../../lib/stone-destination";
import { getReleaseSectionAnchorId } from "../../lib/release-section-anchor";
import { fixtureOptions } from "./fixture-options";
import { renderFamProfiles } from "./lost-fam";
import { test, expect, type Page } from "@playwright/test";
import path from "node:path";
import { writeFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { selectExcerpts } from "../../app/unclejimmy/lost/chronicle-excerpts";
const excerpts = selectExcerpts(
  JSON.parse(readFileSync(".contentlayer/generated/Post/_index.json", "utf8")),
);

// Playwright routing disables caching. Supply the same local fonts on reload
// so the fallback typeface cannot move a restored fragment.
const font = (name: string) =>
  "data:font/woff2;base64," +
  readFileSync(path.join("public/fonts", name + ".woff2")).toString("base64");

let readings: Record<string, string>;
let css: string;
let script: string;
let profiles: Record<string, string>;
let redirects: { source: string; destination: string; permanent: boolean }[];

test.beforeAll(async ({ browser }) => {
  const config = await import(path.resolve("next.config.mjs"));
  redirects = await config.default.redirects();
  const { build } = await import("vite");
  const { default: tailwind } = await import("@tailwindcss/postcss");
  const result = await build({
    ...fixtureOptions,
    css: { postcss: { plugins: [tailwind()] } },
    resolve: {
      alias: [
        {
          find: /^next\/image$/,
          replacement: path.resolve("tests/browser/fixtures/next-image.ts"),
        },
        // Keep the actual server pane. The interactive site chrome and data
        // providers have separate tests and are not loaded by this fixture.
        {
          find: /^(?:\.\/ClientAppShell|@\/lib\/breadcrumb-disable.server|@\/components\/(?:e2e\/E2EOnlyNav|breadcrumbs\/Breadcrumbs|PersistentBannerHost)|@\/app\/_components\/Footer)$/,
          replacement: path.resolve("tests/browser/fixtures/lost-shell.tsx"),
        },
        { find: "@/lib/cn", replacement: path.resolve("app/lib/cn") },
        { find: "@ui", replacement: path.resolve("components/ui") },
        { find: "@", replacement: process.cwd() },
      ],
    },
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
  // Render before navigating so the browser sees the requested hash in the
  // initial document, even when scripting is disabled on the reading page.
  const renderer = await browser.newPage();
  try {
    await renderer.addScriptTag({ content: script });
    readings = await renderer.evaluate(
      `Lost.renderReadings(${JSON.stringify(excerpts)})`,
    );
    profiles = await renderFamProfiles(browser);
  } finally {
    await renderer.close();
  }
  css = bundle.output
    .flatMap((x) =>
      x.type === "asset" && x.fileName.endsWith(".css")
        ? [String(x.source)]
        : [],
    )
    .join("\n");
});

async function mount(
  page: Page,
  hash = "",
  delayImages = false,
  widgets: "all" | "first" | "blocked" = "blocked",
) {
  let requests = 0;
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.hostname === "embed.reddit.com") {
      requests++;
      if (widgets === "blocked" || (widgets === "first" && requests > 1))
        return route.abort();
      // Signal readiness from the widget origin, without imitating its content.
      return route.fulfill({
        contentType: "text/html",
        body: `<script>parent.postMessage(JSON.stringify({type:"resize.embed",data:480}), "http://lost.test")</script>`,
      });
    }
    if (url.hostname !== "lost.test") return route.abort();
    if (url.pathname === "/fixture.js")
      return route.fulfill({ contentType: "text/javascript", body: script });
    const redirect = redirects.find((rule) => rule.source === url.pathname);
    if (redirect) {
      // Playwright only intercepts the first request in an HTTP redirect
      // chain. Follow the configured destination as a new local navigation.
      expect(redirect.permanent).toBe(true);
      return route.fulfill({
        contentType: "text/html",
        body: `<meta http-equiv="refresh" content="0;url=${redirect.destination}">`,
      });
    }
    const resource =
      url.pathname === "/_next/image"
        ? url.searchParams.get("url")!
        : url.pathname;
    if (resource.startsWith("/images/") || resource.startsWith("/fonts/")) {
      if (delayImages && resource.startsWith("/images/"))
        await new Promise((resolve) => setTimeout(resolve, 500));
      return route.fulfill({ path: path.resolve("public", `.${resource}`) });
    }
    if (url.pathname.startsWith("/shaolin/")) {
      const entry = excerpts.find(({ url: href }) => url.pathname === href);
      return entry
        ? route.fulfill({ contentType: "text/plain", body: entry.title })
        : route.abort();
    }
    const slug = url.pathname.split("/").pop()!;
    const [thread, extra] = url.searchParams.getAll("thread");
    const content = url.pathname.startsWith("/unclejimmy/fam/")
      ? profiles[slug]
      : extra === undefined && Object.hasOwn(readings, thread)
        ? readings[thread]
        : readings.whole;
    if (!content) return route.abort();
    const interactive =
      content === readings.reddit || content === readings.photos;
    const client = interactive
      ? `<script src="/fixture.js"></script><script>Lost.hydrate(${JSON.stringify(thread)})</script>`
      : "";
    return route.fulfill({
      contentType: "text/html",
      body: `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>lost. for nikkigirl</title>
      ${["inter/inter-latin-wght-normal", "inter/inter-latin-wght-italic", "jetbrains-mono/jetbrains-mono-latin-wght-normal"].map((name) => `<link rel="preload" href="${font(name)}" as="font" crossorigin>`).join("")}
      <style>${css}
      @font-face{font-family:Inter;font-weight:100 900;src:url('${font("inter/inter-latin-wght-normal")}')}@font-face{font-family:Inter;font-weight:100 900;src:url('${font("inter/inter-latin-wght-italic")}');font-style:italic}
      @font-face{font-family:JBMono;font-weight:100 800;src:url('${font("jetbrains-mono/jetbrains-mono-latin-wght-normal")}')}
      /* Match next/font/local’s metric adjustments in the production build. */
      @font-face{font-family:InterFallback;src:local(Arial),local("Liberation Sans");ascent-override:89.79%;descent-override:22.36%;line-gap-override:0%;size-adjust:107.89%}
      @font-face{font-family:MonoFallback;src:local(Arial),local("Liberation Sans");ascent-override:77.57%;descent-override:22.82%;line-gap-override:0%;size-adjust:131.49%}
      :root{--font-inter:Inter,InterFallback,sans-serif;--font-jbmono:JBMono,MonoFallback,monospace}</style><main>${content}</main>${client}</html>`,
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
  await photo.evaluate((image: HTMLImageElement) => image.decode());
  await expect(photo).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: testInfo.outputPath("milwaukee-mobile.png") });

  await page
    .getByRole("heading", { name: "Rent Free", exact: true })
    .scrollIntoViewIfNeeded();
  const painting = page.getByAltText(/^Noahkopia,/);
  const top = (await painting.boundingBox())!.y;
  await page.mouse.wheel(0, Math.floor(top - 220));
  await expect(
    page.getByRole("heading", { name: "Noahkopia", exact: true }),
  ).toBeInViewport();
  await expect(
    page.locator(
      'article button, article nav, article iframe, article a[href*="docs.google"]',
    ),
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
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const [id, colour] of [
      ["act-i-nikkigirl", "rgb(255, 0, 0)"],
      ["act-ii-unclejimmy", "rgb(255, 127, 0)"],
      ["act-iii-x-man", "rgb(255, 255, 0)"],
      ["act-iv-noahkopia", "rgb(0, 255, 0)"],
      ["act-v-rent-free", "rgb(0, 0, 255)"],
      ["act-vi-lululemon", "rgb(75, 0, 130)"],
      ["act-vii-transformer", "rgb(143, 0, 255)"],
    ]) {
      const act = page.locator(`section[aria-labelledby="${id}"]`);
      await expect(
        act.locator(':scope > header span[aria-hidden="true"]'),
      ).toHaveCSS("background-color", colour);
    }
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

test("all initial act fragments land above their first lines without scripting", async ({
  browser,
}) => {
  const page = await browser.newPage({
    javaScriptEnabled: false,
    viewport: { width: 390, height: 844 },
  });
  try {
    await mount(page, "#act-i-nikkigirl");
    const ids = await page
      .locator('h2[id^="act-"]')
      .evaluateAll((nodes) => nodes.map((n) => n.id));
    expect(ids).toHaveLength(7);
    for (const id of ids) {
      await page.goto("about:blank");
      await page.goto("http://lost.test/unclejimmy/lost#" + id);
      await expect(page.locator("#" + id)).toBeInViewport({ ratio: 1 });
      await page.reload();
      await page.evaluate(() => document.fonts.ready);
      const heading = page.locator("#" + id);
      await expect(heading).toBeInViewport({ ratio: 1 });
      const y = (await heading.boundingBox())!.y;
      expect(y).toBeGreaterThanOrEqual(56);
      expect(y, id).toBeLessThan(250);
    }
  } finally {
    await page.close();
  }
});

test("each Fam invitation enters its scene, returns by Back and connects through the playbill", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mount(page);
  for (const [slug, anchor] of Object.entries({
    "jeff-meff": "act-iv-noahkopia",
    eeeeeeeemma: "act-v-rent-free",
    lulu: "act-vi-lululemon",
    bonnibel: "act-vii-transformer",
    nikkigirl: "unwrapping",
  })) {
    const profile = "http://lost.test/unclejimmy/fam/" + slug;
    const printedSquad = ["jeff-meff", "bonnibel", "lulu"].includes(slug);
    await page.goto(
      printedSquad ? profile.replace("/fam/", "/squad/") : profile,
    );
    await expect(page).toHaveURL(profile);

    await expect(
      page.getByRole("heading", { name: /Collections inspired by/i }),
    ).toBeAttached();
    await expect(
      page.getByRole("heading", { name: /^In the Chronicles$/i }),
    ).toBeAttached();

    await expect(page.locator("link[rel=canonical]")).toHaveAttribute(
      "href",
      "https://www.tullyelly.com/unclejimmy/fam/" + slug,
    );
    const scene = page.locator('a[href^="/unclejimmy/lost"]');
    await expect(scene).toHaveCount(1);
    if (slug === "jeff-meff" || slug === "bonnibel") {
      await expect(page.locator("#family-chronicles")).toBeAttached();
      await expect(page.locator("#family-collections")).toBeAttached();
      await expect(
        page.getByRole("link", {
          name: slug === "jeff-meff" ? "Chromakopia" : "Live From the Garden",
          exact: true,
        }),
      ).toHaveAttribute("href", /^https:\/\/www.reddit.com\/r\//);
      await expect(
        page.locator('[src*="docs.google"],[href*="docs.google"]'),
      ).toHaveCount(0);
      await expect(page.getByText(/stay tuned/i)).toHaveCount(0);
      if (slug === "jeff-meff") {
        await expect(page.getByAltText(/at the concert/)).toHaveCount(1);
        await expect(
          page.getByRole("heading", { name: /volleyball tournaments/i }),
        ).toBeVisible();
      }
    }
    for (
      let tabs = 0;
      tabs < 20 && !(await scene.evaluate((a) => a === document.activeElement));
      tabs++
    ) {
      await page.keyboard.press("Tab");
    }
    await expect(scene).toBeFocused();
    await page.screenshot({ path: info.outputPath(slug + ".png") });
    await page.keyboard.press("Enter");
    await page.waitForURL(
      "http://lost.test/unclejimmy/lost" +
        (slug === "nikkigirl" ? "" : "#" + anchor),
    );
    await page.evaluate(() => document.fonts.ready);
    await expect(page.locator("#" + anchor)).toBeInViewport();
    if (slug !== "nikkigirl")
      await expect(page.locator("#" + anchor)).toBeFocused();
    await page.goBack();
    await expect(page).toHaveURL(profile);
    await page.goForward();
    await page.evaluate(() => document.fonts.ready);
    await expect(page.locator("#" + anchor)).toBeInViewport();
    await page.reload();
    await page.evaluate(() => document.fonts.ready);
    await expect(page.locator("#" + anchor)).toBeInViewport();
    const post = (
      {
        "jeff-meff": "tyler",
        eeeeeeeemma: "wu",
        lulu: "bieber",
        bonnibel: "rtj",
        nikkigirl: "painter",
      } as Record<string, string>
    )[slug];
    await expect(
      page.locator("#reddit-" + post + " footer time"),
    ).toHaveAttribute("datetime", "2026-12-24");
    await page.locator('a[href="/unclejimmy/fam/' + slug + '"]').click();
    await expect(page).toHaveURL(profile);
    await page.goBack();
    await expect(page.locator("#playbill")).toBeVisible();
  }
});

test("play & paintings reads the five canvases alone with native history", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mount(page, "?thread=play");
  await expect(
    page.getByRole("heading", { name: "nikkigirl", exact: true }),
  ).toBeInViewport();
  await expect(
    page.locator("#unwrapping, [id^=reddit-], #playbill, table"),
  ).toHaveCount(0);
  await expect(page.locator("img")).toHaveCount(5);
  await page.reload();
  await expect(page.locator("h2[id^=act-]")).toHaveCount(7);
  await page.screenshot({ path: info.outputPath("play.png") });
  await page.getByRole("link", { name: "the whole thing" }).click();
  await expect(page.locator("#lost-title")).toBeInViewport();
  await expect(
    page.getByText("hi, i’m nikkigirl.", { exact: true }),
  ).not.toBeInViewport();
  await page.goBack();
  await expect(page.locator("#act-i-nikkigirl")).toBeInViewport();
  await page.goto("http://lost.test/unclejimmy/lost?thread=play#act-iii-x-man");
  await expect(page.locator("#act-iii-x-man")).toBeInViewport();
  const painting = page.getByAltText(/^X-MAN,/);
  await painting.scrollIntoViewIfNeeded();
  await painting.evaluate((img: HTMLImageElement) => img.decode());
  await page.screenshot({ path: info.outputPath("act-iii.png") });
});

test("the gift, cast, six linked sources and visible data follow the script", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mount(page);
  await expect(
    page.getByText("hi, i’m nikkigirl.", { exact: true }),
  ).toBeInViewport();
  await expect(page.locator("article[id^=reddit-]")).toHaveCount(6);
  await expect(page.locator("table tfoot td")).toHaveText([
    "+122",
    "10",
    "+126",
    "42",
  ]);
  await expect(page.locator("h2[id^=act-]")).toHaveText([
    "nikkigirl",
    "unclejimmy",
    "X-MAN",
    "Noahkopia",
    "Rent Free",
    "Lululemon",
    "Transformer",
  ]);
  const closing = page.getByRole("region", { name: "Closing" });
  const last = closing.getByText("this time you get to keep it.", {
    exact: true,
  });
  const canvas = closing.getByRole("img", { name: /little yellow 32/ });
  await expect(canvas).toHaveCSS("object-fit", "contain");
  await expect(canvas).toHaveCSS("transform", "none");
  const frame = (await canvas.boundingBox())!;
  expect(frame.width / frame.height).toBeCloseTo(1920 / 2550, 3);
  const gap =
    (await page.locator("#playbill").boundingBox())!.y -
    (await last.boundingBox())!.y -
    (await last.boundingBox())!.height;
  expect(gap).toBeGreaterThan(100);
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("link", { name: "the whole thing", exact: true }),
  ).toBeFocused();
  const anchors = await page
    .locator("[id]")
    .evaluateAll((els) => els.map((el) => el.id));
  expect(new Set(anchors).size).toBe(anchors.length);
  for (const href of await page
    .locator('a[href^="#"]')
    .evaluateAll((els) => els.map((el) => el.getAttribute("href")!))) {
    expect(anchors).toContain(href.slice(1));
  }
  await page.locator('table a[href="#reddit-tyler"]').click();
  await expect(page.locator("#reddit-tyler-title")).toBeInViewport();
  await page.goBack();
  await expect(page.locator("table")).toBeInViewport();

  // Only position the camera for evidence after navigation assertions.
  await page.evaluate(async () => {
    await Promise.all(
      [...document.images].map((img) => {
        img.loading = "eager";
        return img.decode();
      }),
    );
  });
  for (const [name, selector] of Object.entries({
    unwrapping: "#unwrapping",
    speech: "#unwrapping strong:first-of-type >> nth=0",
    switcher: "#read-lost",
    opening: "#lost-title",
    wave: "#act-i-nikkigirl",
    invitation:
      "section[aria-labelledby=act-iii-x-man] p:has-text('Come home')",
    noahkopia: "img[alt^=Noahkopia]",
    promise: "#reddit-tyler",
    record: "img[alt^='Dad in the foreground']",
    back: "#act-v-rent-free",
    shirt: "img[alt^='Rent Free']",
    lulu: "img[alt^=Lululemon]",
    transformer: "img[alt^=Transformer]",
    gift: "section[aria-label=Closing]",
    cast: "#playbill",
    data: "table",
    home: "#homeward",
    paint: "#paint",
    groot: "#act-ii-unclejimmy",
    returnHome: "#act-iii-x-man",
    intermission: "#intermission",
  })) {
    const top = (await page.locator(selector).boundingBox())!.y;
    await page.evaluate(
      (delta) => window.scrollBy(0, delta),
      top - (name === "invitation" ? 240 : 120),
    );
    if (name === "unwrapping") await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: info.outputPath(name + ".png") });
  }
  async function captureGift(name: string) {
    await canvas.scrollIntoViewIfNeeded();
    await canvas.evaluate(async (img: HTMLImageElement) => {
      await img.decode();
      await new Promise(requestAnimationFrame);
    });
    // A new responsive image can finish decoding before Chromium paints it.
    await expect
      .poll(async () => {
        const photo = await closing.screenshot({ path: info.outputPath(name) });
        return photo.length;
      })
      .toBeGreaterThan(100000);
  }
  await page.setViewportSize({ width: 320, height: 900 });
  await captureGift("gift-320.png");
  await page
    .locator("table")
    .screenshot({ path: info.outputPath("table-320.png") });
  await page.setViewportSize({ width: 1440, height: 1000 });
  // Resizing selects a new srcset candidate. Wait for that frame, too.
  await page.evaluate(async () => {
    await new Promise(requestAnimationFrame);
    await Promise.all([...document.images].map((img) => img.decode()));
    await new Promise(requestAnimationFrame);
  });
  await captureGift("gift-wide.png");
  const concert = page.locator("#reddit-tyler + figure");
  await concert.scrollIntoViewIfNeeded();
  await concert
    .locator("img")
    .evaluate((img: HTMLImageElement) => img.decode());
  const wide = await concert.screenshot({
    path: info.outputPath("concert-wide.png"),
  });
  expect(wide.length).toBeGreaterThan(100000);
  await page.locator("#lost-title").scrollIntoViewIfNeeded();
  await page
    .locator("header img")
    .evaluate((img: HTMLImageElement) => img.decode());
  await page
    .locator('article[aria-labelledby="lost-title"] > header')
    .screenshot({ path: info.outputPath("opening-wide.png") });
});

for (const mode of ["blocked", "first", "all"] as const) {
  test(`reddit uses only confirmed widgets with ${mode} responding`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width: 320, height: 820 });
    await mount(page, "?thread=reddit", false, mode);
    const count = mode === "blocked" ? 0 : mode === "first" ? 1 : 6;
    const frames = page.locator('iframe[src^="https://embed.reddit.com/"]');
    await expect(frames).toHaveCount(6);
    await expect(page.locator("iframe:visible")).toHaveCount(count);
    await expect(page.locator("article[id^=reddit-]:visible")).toHaveCount(
      6 - count,
    );
    await expect(page.locator("details[open]")).toHaveCount(6 - count);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    if (mode === "blocked")
      await page.screenshot({ path: info.outputPath("reddit-offline.png") });
    if (count) {
      const summary = page.locator("summary:visible").first();
      await summary.focus();
      await page.keyboard.press("Enter");
      await expect(page.locator("details[open]")).toHaveCount(7 - count);
    }
    await page.getByRole("link", { name: "the whole thing" }).click();
    await expect(page.locator("iframe")).toHaveCount(0);
    await expect(page.locator("article[id^=reddit-]")).toHaveCount(6);
    await page.goBack();
    await expect(frames).toHaveCount(6);
  });
}

test("photos open the ordered viewer, restore focus and clear the dialog on exit", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await mount(page, "?thread=photos", true);
  const prints = page.getByRole("button");
  await expect(prints).toHaveCount(8);
  await expect(
    page.locator("article, iframe, table, [data-script]"),
  ).toHaveCount(0);
  const dialog = page.getByRole("dialog");
  const counter = page.getByTestId("image-lightbox-counter");
  for (const index of [0, 4, 7]) {
    const print = prints.nth(index);
    const img = print.locator("img");
    await print.scrollIntoViewIfNeeded();
    const before = (await img.boundingBox())!;
    await img.evaluate((el: HTMLImageElement) => el.decode());
    expect((await img.boundingBox())!.height).toBeCloseTo(before.height, 0);
    if (!index) await page.screenshot({ path: info.outputPath("photos.png") });
    const alt = await img.getAttribute("alt");
    await print.focus();
    await page.keyboard.press("Enter");
    await expect(counter).toHaveText(`${index + 1} / 8`);
    await expect(
      dialog.locator(".yarl__slide_current img").first(),
    ).toHaveAttribute("alt", alt!);
    if (index === 4) {
      await page.keyboard.press("ArrowRight");
      await expect(counter).toHaveText("6 / 8");
      await page.setViewportSize({ width: 844, height: 390 });
      const concert = dialog.getByAltText(/^Noah, Dad and Bonnibel/);
      await concert.evaluate((el: HTMLImageElement) => el.decode());
      await expect(concert).toBeInViewport({ ratio: 1 });
      await page.screenshot({ path: info.outputPath("viewer.png") });
      await dialog.getByRole("button", { name: "Zoom in" }).click();
      await expect(
        dialog.getByRole("button", { name: "Zoom out" }),
      ).toBeEnabled();
      await page.setViewportSize({ width: 390, height: 844 });
    }
    await page.keyboard.press("Escape");
    await expect(print).toBeFocused();
    await expect(print).toBeInViewport();
  }
  await page.getByRole("link", { name: "the whole thing" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.locator("[data-scroll-locked]")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("the photo viewer accepts a touch swipe", async ({ browser }) => {
  const context = await browser.newContext({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  });
  try {
    const page = await context.newPage();
    await mount(page, "?thread=photos");
    await page.getByRole("button").first().tap();
    const counter = page.getByTestId("image-lightbox-counter");
    await expect(counter).toHaveText("1 / 8");
    const session = await context.newCDPSession(page);
    for (const x of [340, 270, 200, 120, 60, 0]) {
      await session.send("Input.dispatchTouchEvent", {
        type: x === 340 ? "touchStart" : x ? "touchMove" : "touchEnd",
        touchPoints: x ? [{ x, y: 410 }] : [],
      });
    }
    await expect(counter).toHaveText("2 / 8");
    await page.getByRole("button", { name: "Close image viewer" }).tap();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  } finally {
    await context.close();
  }
});

test("chronicles follow all twelve publication dates and return from a linked article", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mount(page, "?thread=chronicles");
  const titles = page.locator("article h2 a");
  await expect(titles).toHaveCount(12);
  await expect(titles).toHaveText(excerpts.map((post) => post.title));
  await expect(page.locator("article header time")).toHaveCount(12);
  await expect(page.locator("article figcaption time")).toHaveAttribute(
    "datetime",
    "2025-02-06",
  );
  await expect(
    page.locator("[data-script],iframe,table,article[id^=reddit-]"),
  ).toHaveCount(0);
  await page.screenshot({ path: info.outputPath("chronicles.png") });
  const water = page.locator("#chronicle-water a");
  await water.scrollIntoViewIfNeeded();
  const top = (await water.boundingBox())!.y;
  await water.click();
  await expect(page).toHaveURL("http://lost.test/shaolin/water");
  await page.goBack();
  await expect(water).toBeInViewport();
  await expect
    .poll(async () => (await water.boundingBox())!.y)
    .toBeCloseTo(top, 0);
  await page.getByRole("link", { name: "the whole thing" }).click();
  await expect(page.locator("#lost-title")).toBeInViewport();
});

test("all five threads are readable without scripts and reflow with enlarged text", async ({
  browser,
}, info) => {
  const page = await browser.newPage({
    javaScriptEnabled: false,
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  try {
    await mount(page);
    for (const thread of ["whole", "play", "reddit", "photos", "chronicles"]) {
      if (thread !== "whole")
        await page.goto("http://lost.test/unclejimmy/lost?thread=" + thread);
      await page.evaluate(() => document.fonts.ready);
      await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
      const links = page
        .getByRole("navigation", { name: "Read lost" })
        .getByRole("link");
      await expect(links).toHaveText([
        "the whole thing",
        "play & paintings",
        "reddit",
        "photos",
        "chronicles",
      ]);
      await expect(
        page.locator("#read-lost a[aria-current=page]"),
      ).toHaveAttribute(
        "href",
        "/unclejimmy/lost" +
          (thread === "whole" ? "" : "?thread=" + thread) +
          "#read-lost",
      );
      await expect(page.locator("#unwrapping")).toHaveCount(
        thread === "whole" ? 1 : 0,
      );
      await expect(page.locator("article[id^=reddit-]:visible")).toHaveCount(
        ["whole", "reddit"].includes(thread) ? 6 : 0,
      );
      await expect(page.locator("h2[id^=act-]")).toHaveCount(
        ["whole", "play"].includes(thread) ? 7 : 0,
      );
      await expect(page.locator("h2[id^=chronicle-]")).toHaveCount(
        thread === "chronicles" ? 12 : 0,
      );
      const ids = await page
        .locator("[id]")
        .evaluateAll((els) => els.map((el) => el.id));
      expect(new Set(ids).size).toBe(ids.length);
      if (process.env.LOST_PRIVATE_PROOF === "1") {
        await writeFile(
          info.outputPath(thread + ".html"),
          await page.content(),
        );
        await writeFile(
          info.outputPath(thread + ".txt"),
          await page.locator("body").ariaSnapshot(),
        );
      }
      await page.setViewportSize({ width: 320, height: 900 });
      await page.evaluate(
        () => (document.documentElement.style.fontSize = "32px"),
      );
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
        thread,
      ).toBeLessThanOrEqual(320);
      await page.setViewportSize({ width: 390, height: 844 });
    }
    if (process.env.LOST_PRIVATE_PROOF === "1")
      await writeFile(info.outputPath("fixture.js"), script);
  } finally {
    await page.close();
  }
});

test("the row follows the performance, switches one reading and keeps native history", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mount(page);
  await expect(page.locator("#unwrapping + #read-lost")).toHaveCount(1);
  await expect(
    page.getByText("hi, i’m nikkigirl.", { exact: true }),
  ).toBeInViewport();
  const row = page.getByRole("navigation", { name: "Read lost" });
  await page.keyboard.press("Tab");
  await expect(
    row.getByRole("link", { name: "the whole thing" }),
  ).toBeFocused();
  await page.keyboard.press("Tab");
  const previous = await row.boundingBox();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\?thread=play#read-lost$/);
  await expect(row).toBeFocused();
  await page.goBack();
  await expect(page).toHaveURL("http://lost.test/unclejimmy/lost");
  await expect
    .poll(async () => (await row.boundingBox())!.y)
    .toBeCloseTo(previous!.y, 0);
  await page.goForward();
  await expect(row.locator("[aria-current]")).toHaveText("play & paintings");
  for (const name of ["reddit", "photos", "chronicles", "the whole thing"]) {
    await row.getByRole("link", { name }).click();
    await expect(row).toBeInViewport();
    await expect(row.locator("[aria-current]")).toHaveText(name);
    await expect(page.locator("#unwrapping")).toHaveCount(
      name === "the whole thing" ? 1 : 0,
    );
    await expect(page.locator("iframe")).toHaveCount(name === "reddit" ? 6 : 0);
    await page.getByRole("link", { name: "change thread" }).click();
    await expect(row).toBeInViewport();
  }
  await expect(page.locator("#lost-title")).toBeInViewport();
  await page.goto(
    "http://lost.test/unclejimmy/lost?thread=unknown#reddit-painter",
  );
  await expect(page.locator("#reddit-painter-title")).toBeInViewport();
  await page.reload();
  await expect(page.locator("#reddit-painter-title")).toBeInViewport();
  await page.goto("http://lost.test/unclejimmy/lost");
  await expect(
    page.getByText("hi, i’m nikkigirl.", { exact: true }),
  ).toBeInViewport();
});

for (const width of [390, 1440]) {
  test("signed-out Stone destinations at " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await mount(page);
    const origin = "http://lost.test";
    const key = "box-17-heisman";
    const paths = [
      "/shaolin/the-lazer",
      "/unclejimmy/lost",
      "/cardattack/tcdb-trades/1152101",
    ];
    const examples = [
      [{ kind: "section", key }, "#release-section-2", "BOX-17-HEISMAN"],
      [
        { kind: "lost", thread: "play", act: "act-iii-x-man" },
        "#act-iii-x-man",
        "X-MAN",
      ],
      [{ kind: "trade", id: "1152101" }, "h1", "TCDb Trade 1152101"],
    ] as const;
    for (const [input, selector, title] of examples) {
      const result = await resolveStoneDestination(input, {
        posts: [
          {
            slug: "the-lazer",
            draft: false,
            passages: {
              sections: [
                { ordinal: 1, persona: "cardattack" },
                { ordinal: 2, sectionKey: key, persona: "cardattack" },
              ],
            },
          },
        ],
        publicPath: async (path) => (paths.includes(path) ? path : null),
      });
      if (result.status !== "ready") throw Error(result.status);
      const entry = origin + "/fixture";
      const filtered = origin + "/fixture?tag=family";
      const fixture = async (route: import("@playwright/test").Route) => {
        const path = new URL(route.request().url()).pathname;
        if (path === "/fixture")
          return route.fulfill({
            contentType: "text/html",
            body: `<a href="${result.href}">Open</a>`,
          });
        if (path !== paths[0] && path !== paths[2]) return route.fallback();
        const body =
          path === paths[0]
            ? `<div id="${getReleaseSectionAnchorId(1)}" style="height:110vh">Earlier</div><div id="${getReleaseSectionAnchorId(2)}" style="scroll-margin-top:6rem">BOX-17-HEISMAN</div>`
            : "<h1>TCDb Trade 1152101</h1>";
        return route.fulfill({
          contentType: "text/html",
          body: `<!doctype html><header style="position:sticky;top:0;height:64px">Fixture</header>${body}<a href="/fixture">Return</a><div style="height:120vh"></div>`,
        });
      };
      await page.route("**/*", fixture);
      const landed = async () => {
        await expect(page).toHaveURL(origin + result.href);
        const target = page.locator(selector);
        await expect(target).toHaveText(title);
        await expect(target).toBeInViewport();
        await expect
          .poll(() => target.evaluate((el) => el.getBoundingClientRect().top))
          .toBeGreaterThanOrEqual(64);
      };
      for (const from of [entry, filtered]) {
        await page.goto(from);
        await page.keyboard.press("Tab");
        await expect(page.getByRole("link", { name: "Open" })).toBeFocused();
        await page.keyboard.press("Enter");
        await landed();
        await page.reload();
        await landed();
        await page.goBack();
        await expect(page).toHaveURL(from);
        await page.goForward();
        await landed();
        await page.keyboard.press("Tab");
        await expect(page.locator(":focus")).toBeInViewport();
      }
      await page.unroute("**/*", fixture);
    }
  });
}
