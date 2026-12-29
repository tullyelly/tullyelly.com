import {
  checkReturn,
  stablePosition,
  returnEvidence,
} from "./navigation-assertion.mjs";
import assert from "node:assert/strict";
import { chromium, firefox, webkit } from "@playwright/test";
const base = new URL(process.argv[2]).origin;
const engine = process.env.ENGINE || "chromium";
const browser = await { chromium, firefox, webkit }[engine].launch({
  executablePath: process.env.BROWSER_PATH,
});
async function measure(link) {
  await link.waitFor({ state: "attached" });
  await link.page().evaluate(() => document.fonts.ready.then(() => true));
  return stablePosition(
    () =>
      link.evaluate((a) => {
        const box = a.getBoundingClientRect();
        return {
          url: location.href,
          href: a.href,
          y: box.top,
          scrollY,
          visible: box.bottom > 0 && box.top < innerHeight,
          focused: document.activeElement === a,
          focus:
            document.activeElement?.getAttribute("href") ??
            document.activeElement?.tagName,
          restoration: history.scrollRestoration,
        };
      }),
    (ms) => link.page().waitForTimeout(ms),
  );
}
const failures = [];
for (const width of [390, 1440])
  for (const entry of ["direct", "lost", "fragment"])
    for (const keyboard of [false, true]) {
      const page = await browser.newPage({
        viewport: { width, height: width === 390 ? 844 : 960 },
        serviceWorkers: "block",
      });
      page.setDefaultTimeout(12000);
      const label = [
        engine,
        width,
        entry,
        keyboard ? "keyboard" : "pointer",
      ].join("-");
      try {
        await page.route("**/*", async (r) => {
          if (
            process.env.DELAY_MEDIA === "1" &&
            ["image", "font"].includes(r.request().resourceType())
          )
            await new Promise((resolve) => setTimeout(resolve, 500));
          return r.request().method() === "GET" &&
            new URL(r.request().url()).origin === base
            ? r.continue()
            : r.abort();
        });
        const water = "/shaolin/water";
        await page.goto(
          base +
            (entry === "lost" ? "/unclejimmy/lost?thread=chronicles" : water),
        );
        if (entry === "fragment") {
          const id = await page
            .locator("main h1[id],main [id^=release-section],main[id]")
            .first()
            .getAttribute("id");
          await page.goto(base + water + "#" + id);
          await page.reload();
        }
        if (keyboard) await page.reload();
        async function depart(selector) {
          const a = page.locator(selector).first();
          await measure(a);
          await a.evaluate((el) =>
            window.scrollBy({
              top: el.getBoundingClientRect().top - 400,
              behavior: "instant",
            }),
          );
          if (keyboard) await a.focus();
          const before = await measure(a);
          console.log(label, "depart", before);
          if (keyboard) await page.keyboard.press("Enter");
          else await a.click();
          assert.equal(page.context().pages().length, 1, "new tab");
          await page.waitForURL(before.href);
          await page.locator("main h1").first().waitFor({ state: "attached" });
          await page.waitForTimeout(900);
          return async (direction) => {
            await page[direction]();
            const after = await measure(a);
            console.log(
              label,
              returnEvidence(
                engine,
                page.viewportSize(),
                "live read-only",
                direction,
                before,
                after,
              ),
            );
            if (process.env.SHOTS)
              await page.screenshot({
                path:
                  process.env.SHOTS +
                  "/" +
                  label +
                  "-" +
                  direction +
                  "-" +
                  Math.round(before.scrollY) +
                  ".png",
              });
            try {
              checkReturn(before, after, process.env.DELAY_MEDIA === "1");
            } catch (e) {
              failures.push([label, direction, e.message]);
            }
          };
        }
        const archive =
          entry === "lost" ? await depart("#chronicle-water a") : null;
        const tag = await depart('main p a[data-person-tag="nikkigirl"]');
        await tag("goBack");
        if (archive) {
          await archive("goBack");
          await tag("goForward");
        }
      } catch (e) {
        failures.push([label, e.message.slice(0, 240)]);
      } finally {
        await page.context().close();
      }
    }
await browser.close();
console.log(failures);
if (failures.length) process.exitCode = 1;
