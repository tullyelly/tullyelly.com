import {
  checkReturn,
  stablePosition,
  returnEvidence,
} from "./navigation-assertion.mjs";
import assert from "node:assert/strict";
import { chromium, firefox, webkit } from "@playwright/test";

const base = new URL(process.argv[2]).origin;
const engine = process.env.ENGINE ?? "chromium";
const browser = await { chromium, firefox, webkit }[engine].launch({
  executablePath: process.env.BROWSER_PATH,
});
const failures = [];
for (const width of [390, 1440]) {
  const page = await browser.newPage({
    viewport: { width, height: width === 390 ? 844 : 960 },
    serviceWorkers: "block",
    reducedMotion: "reduce",
  });
  page.setDefaultTimeout(15000);
  await page.route("**/*", (r) =>
    r.request().method() === "GET" && new URL(r.request().url()).origin === base
      ? r.continue()
      : r.abort(),
  );
  const entries = [];
  const chart =
    'main section[aria-labelledby="tcdb-card-traffic-title"] select';
  const sort = 'select[aria-label="Sort homies"]';
  const tag = 'main p a[data-person-tag="nikkigirl"]';
  const article = "/shaolin/lost#release-section-1";
  async function settled(selector) {
    const el = page.locator(selector).first();
    await el.waitFor({ state: "attached" });
    await page.evaluate(() => document.fonts.ready.then(() => true));
    await stablePosition(
      () => snapshot(el),
      (ms) => page.waitForTimeout(ms),
    );
    return el;
  }
  async function snapshot(el) {
    return el.evaluate(
      (node, { chart, sort }) => {
        const box = node.getBoundingClientRect();
        return {
          url: location.href,
          href: node.href ?? node.id,
          chart: document.querySelector(chart)?.value,
          sort: document.querySelector(sort)?.value,
          focused: document.activeElement === node,
          y: box.top,
          scrollY,
          visible: box.bottom > 0 && box.top < innerHeight,
        };
      },
      { chart, sort },
    );
  }
  async function step(selector, next, day) {
    const el = await settled(selector);
    if (day != null) {
      const select = page.locator(chart);
      await select.selectOption({ index: day });
    }
    await el.evaluate((n) =>
      scrollBy({
        top: n.getBoundingClientRect().top - 310,
        behavior: "instant",
      }),
    );
    if (next === "enter") await el.focus();
    await page.waitForTimeout(300);
    const point = await snapshot(el);
    console.log(engine, width, entries.length, point);
    assert.ok(point.visible);
    entries.push({ selector, point });
    if (next === "enter") {
      await page.keyboard.press("Enter");
      await page.waitForURL(point.href);
    } else if (next === "sort") {
      await el.selectOption("name");
      await page.waitForURL(/sort=name/);
    } else if (next) await page.goto(base + next);
  }
  try {
    await page.goto(base + "/shaolin/water");
    await step(tag, "enter");
    await step("main h1", "/unclejimmy/lost?thread=chronicles");
    await step("#chronicle-water a", "enter");
    await step(tag, "enter");
    await step("main h1", article);
    await step("#release-section-1", "/cardattack/homies", 1);
    await step(sort, "sort");
    await step(
      ':is(#homie-directory-data,table[aria-label="Homie directory table"]) a[href^="/cardattack/homies/"]:visible',
      "enter",
    );
    await step("main h1", article);
    await step('#release-section-1 a[href="/unclejimmy/lost"]', "enter", 3);
    await step("#read-lost");
    assert.equal(entries.length, 11);
    for (const direction of ["goBack", "goForward"]) {
      for (let i = 1; i <= 10; i++) {
        const index = direction === "goBack" ? 10 - i : i;
        const { selector, point } = entries[index];
        await page[direction]();
        try {
          await page.waitForURL(point.url);
          const after = await snapshot(await settled(selector));
          console.log(
            index,
            returnEvidence(
              engine,
              page.viewportSize(),
              "live read-only",
              direction,
              point,
              after,
            ),
          );
          assert.equal(after.sort, point.sort, "directory sort");
          assert.equal(after.chart, point.chart, "chart date");
          checkReturn(point, after);
        } catch (error) {
          failures.push([width, direction, index, error.message.slice(0, 150)]);
        }
      }
    }
  } catch (error) {
    failures.push([width, entries.length, error.message.slice(0, 220)]);
  } finally {
    await page.context().close();
  }
}
await browser.close();
console.log(failures);
if (failures.length) process.exitCode = 1;
