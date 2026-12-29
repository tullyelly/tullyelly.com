import {
  returnEvidence,
  checkReturn,
} from "../../scripts/navigation-assertion.mjs";
import { fixtureOptions } from "./fixture-options";
import { test, expect } from "@playwright/test";
import path from "node:path";
let script: string;
test.beforeAll(async () => {
  const { build } = await import("vite");
  const result = await build({
    ...fixtureOptions,
    define: { "process.env.NODE_ENV": JSON.stringify("production") },
    build: {
      write: false,
      lib: {
        entry: path.resolve("tests/browser/fixtures/reading-return.ts"),
        formats: ["iife"],
        name: "Reading",
      },
    },
  });
  const bundle = Array.isArray(result) ? result[0] : result;
  if (!("output" in bundle)) throw Error("missing fixture");
  script = bundle.output[0].code;
});
for (const width of [390, 1440]) {
  test(
    "ten native traversals each way at " + width,
    async ({ page, context, browserName }, info) => {
      await page.setViewportSize({ width, height: 844 });
      await page.emulateMedia({ reducedMotion: "reduce" });
      await context.route("**/*", (route) =>
        route.fulfill({
          contentType: "text/html",
          body: "<!doctype html><main></main><script>" + script + "</script>",
        }),
      );
      // Gecko and WebKit reject even intercepted navigations in offline mode.
      // Every request is fulfilled in memory before enabling navigation.
      if (browserName !== "chromium") {
        await context.routeWebSocket("**/*", (socket) => socket.close());
        await context.setOffline(false);
      }
      if (width === 390)
        await context.addInitScript(() => {
          Object.defineProperty(window, "sessionStorage", {
            get() {
              throw Error("disabled");
            },
          });
        });
      await page.goto("https://fixture.invalid/story");
      const source = page.locator("#source");
      const positions: number[] = [];
      for (let i = 0; i <= 10; i++) {
        await source.evaluate(
          (el, y) => scrollBy(0, el.getBoundingClientRect().top - y),
          240 + i * 12,
        );
        positions.push(
          await source.evaluate((el) => el.getBoundingClientRect().top),
        );
        if (i === 10) break;
        await source.focus();
        await page.keyboard.press("Enter");
        await expect(page.locator("output")).toHaveText(String(i + 1));
      }
      for (const direction of ["goBack", "goForward"] as const) {
        for (let i = 1; i <= 10; i++) {
          const index = direction === "goBack" ? 10 - i : i;
          await page[direction]();
          await expect(page).toHaveURL(
            "https://fixture.invalid/" + (index % 2 ? "other" : "story"),
          );
          await expect(page.locator("output")).toHaveText(String(index));
          if (index < 10) await expect(source).toBeFocused();
          if (i === 1) {
            expect(
              await source.evaluate((el) =>
                el.getAnimations().some((a) => a.id === "reading-return"),
              ),
            ).toBe(true);
            expect(
              await source.evaluate((el) => el.getAttributeNames().sort()),
            ).toEqual(["href", "id"]);
          }
          await expect
            .poll(async () =>
              Math.abs(
                (await source.evaluate(
                  (el) => el.getBoundingClientRect().top,
                )) - positions[index],
              ),
            )
            .toBeLessThanOrEqual(2);
          const actual = await source.evaluate((el) => ({
            focused: document.activeElement === el,
            y: el.getBoundingClientRect().top,
            visible:
              el.getBoundingClientRect().bottom > 0 &&
              el.getBoundingClientRect().top < innerHeight,
          }));
          const expected = { focused: index < 10, y: positions[index] };
          await info.attach(direction + "-" + index, {
            body: JSON.stringify(
              returnEvidence(
                browserName,
                page.viewportSize(),
                "fixture",
                direction,
                expected,
                actual,
              ),
            ),
            contentType: "application/json",
          });
          checkReturn(expected, actual);
          if (index === 0) {
            await page.keyboard.press("Tab");
            await expect(page.getByText("next", { exact: true })).toBeFocused();
          }
        }
      }
      const fresh = await context.newPage();
      await fresh.goto(page.url());
      await expect(fresh.locator("output")).toHaveText("fresh");
      expect(
        await fresh.evaluate(() =>
          document.getAnimations().some((a) => a.id === "reading-return"),
        ),
      ).toBe(false);
    },
  );
}
