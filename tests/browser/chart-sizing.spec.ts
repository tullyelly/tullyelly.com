import { fixtureOptions } from "./fixture-options";
import { mkdir, writeFile, readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { test, expect, type Page } from "@playwright/test";
import path from "node:path";

test.use({ hasTouch: true, contextOptions: { reducedMotion: "reduce" } });

let script: string;
let css: string;

test.beforeAll(async () => {
  const { build } = await import("vite");
  const { default: tailwind } = await import("@tailwindcss/postcss");
  const result = await build({
    ...fixtureOptions,
    css: { postcss: { plugins: [tailwind()] } },
    resolve: {
      alias: {
        "@/lib/cn": path.resolve("app/lib/cn.ts"),
        "@": process.cwd(),
        "@ui": path.resolve("components/ui"),
        "next/navigation": path.resolve(
          "tests/browser/fixtures/category-navigation.ts",
        ),
      },
    },
    esbuild: { jsx: "automatic" },
    // Next client primitives reference compile-time environment flags. No env files
    // or runtime credentials enter this isolated browser bundle.
    define: {
      "process.env.NODE_ENV": JSON.stringify("production"),
      "process.env": "{}",
    },
    build: {
      write: false,
      lib: {
        entry: path.resolve("tests/browser/fixtures/chart-sizing.tsx"),
        name: "ChartSizing",
        formats: ["iife"],
      },
    },
  });
  const bundle = Array.isArray(result) ? result[0] : result;
  if (!("output" in bundle)) throw new Error("Expected a chart fixture bundle");
  script = bundle.output
    .filter((item) => item.type === "chunk")
    .map((item) => item.code)
    .join("\n");
  css = bundle.output
    .flatMap((item) =>
      item.type === "asset" && item.fileName.endsWith(".css")
        ? [String(item.source)]
        : [],
    )
    .join("\n");
  expect(css).not.toBe("");
});

async function mount(page: Page, query = "") {
  const warnings: string[] = [];
  const errors: string[] = [];
  page.on("console", (message) => {
    if (
      /The width\(.*and height\(.*should be greater than 0/.test(message.text())
    )
      warnings.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route("http://charts.test/**", (route) =>
    route.fulfill({ contentType: "text/html", body: '<div id="root"></div>' }),
  );
  await page.goto(`http://charts.test/${query}`);
  await page.addStyleTag({ content: css });
  await page.addScriptTag({ content: script });
  expect(errors).toEqual([]);
  return { warnings, errors };
}

const charts = [
  ["archive-traffic-chart", 300],
  ["tcdb-card-traffic-chart", 320],
  ["persona-activity-chart", 300],
  ["homie-card-count-sparkline", 96],
  ["clan-card-count-sparkline", 96],
  ["category-card-count-chart", 96],
  ["category-ranking-chart", 96],
  ["homie-tag-usage-chart", 384],
  ["squad-commentary-chart", 360],
] as const;

async function expectSizedCharts(page: Page, rem = 16, compact = false) {
  for (const [id, reservedHeight] of charts) {
    const chart = page.getByTestId(id);
    if (id === "squad-commentary-chart" || id === "homie-tag-usage-chart") {
      const bars = chart.locator(".recharts-bar-rectangle path");
      await expect(bars).toHaveCount(
        compact && id === "homie-tag-usage-chart" ? 3 : 8,
      );
      await expect
        .poll(() => chart.evaluate((el) => el.scrollWidth <= el.clientWidth))
        .toBe(true);
      await expect(bars.first()).toBeVisible();
      continue;
    }
    await expect(
      chart.locator(".recharts-wrapper > svg.recharts-surface"),
    ).toHaveCount(1);
    await expect
      .poll(() =>
        chart.evaluate((node) => {
          const svg = node.querySelector(
            ".recharts-wrapper > svg.recharts-surface",
          )!;
          const wrapper = svg.closest(".recharts-wrapper")!;
          const actual = wrapper.getBoundingClientRect();
          const reservation = node.getBoundingClientRect();
          return (
            Number(svg.getAttribute("width")) > 0 &&
            Number(svg.getAttribute("height")) > 0 &&
            Math.abs(Number(svg.getAttribute("width")) - actual.width) <= 1 &&
            Math.abs(Number(svg.getAttribute("height")) - actual.height) <= 1 &&
            Math.abs(actual.width - reservation.width) <= 1 &&
            Math.abs(actual.height - reservation.height) <= 1
          );
        }),
      )
      .toBe(true);
    const expectedHeight =
      id.includes("sparkline") ||
      ["category-card-count-chart", "category-ranking-chart"].includes(id)
        ? 6 * rem
        : id === "tcdb-card-traffic-chart" && page.viewportSize()!.width < 768
          ? 250
          : reservedHeight;
    await expect
      .poll(() =>
        chart
          .locator(".recharts-wrapper > svg.recharts-surface")
          .getAttribute("height")
          .then(Number),
      )
      .toBe(expectedHeight);
    await expect(
      chart
        .locator(".recharts-line-curve, .recharts-bar-rectangle path")
        .first(),
    ).toBeVisible();
  }
}

test("detects the original warning with real Recharts", async ({ page }) => {
  const { warnings, errors } = await mount(page, "?legacy=1");
  await expect
    .poll(() =>
      warnings.some(
        (warning) =>
          warning.includes("width(-1)") && warning.includes("height(-1)"),
      ),
    )
    .toBe(true);
  await expect(
    page.locator(".recharts-wrapper > svg.recharts-surface"),
  ).toBeVisible();
  expect(errors).toEqual([]);
});

test("sizes all nine charts on load, remount, narrow layout and resize", async ({
  page,
}) => {
  const { warnings, errors } = await mount(page);
  await expectSizedCharts(page);
  await page.getByRole("button", { name: "Navigate", exact: true }).click();
  await expectSizedCharts(page);
  for (const width of [280, 390, 900]) {
    await page.setViewportSize({ width, height: 900 });
    await expectSizedCharts(page);
  }
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "20px";
  });
  await expectSizedCharts(page, 20);
  await page.getByRole("button", { name: "Change tag count" }).click();
  await expectSizedCharts(page, 20, true);
  expect(warnings).toEqual([]);
  expect(errors).toEqual([]);
});

test("measures charts mounted hidden and recovers after repeated visibility changes", async ({
  page,
}) => {
  const { warnings, errors } = await mount(page, "?hidden=1");
  for (let i = 0; i < 2; i++) {
    await page.getByRole("button", { name: "Toggle visibility" }).click();
    await expectSizedCharts(page);
    await page.getByRole("button", { name: "Toggle visibility" }).click();
    await expect(page.locator("main")).toBeHidden();
    await page.setViewportSize({ width: i === 0 ? 390 : 900, height: 900 });
  }
  await page.getByRole("button", { name: "Toggle visibility" }).click();
  await expectSizedCharts(page);
  expect(warnings).toEqual([]);
  expect(errors).toEqual([]);
});

test("preserves empty states and renders charts when data returns", async ({
  page,
}) => {
  const { warnings, errors } = await mount(page);
  await expectSizedCharts(page);
  await page.getByRole("button", { name: "Toggle empty" }).click();
  await expect(
    page.locator(".recharts-wrapper > svg.recharts-surface"),
  ).toHaveCount(1);
  await expect(page.getByTestId("tcdb-card-traffic-chart")).toBeVisible();
  await expect(
    page.getByText("No TCDb card traffic in this 10-day window."),
  ).toBeVisible();
  await expect(page.getByText("No weekly observations yet.")).toBeVisible();
  await expect(
    page.getByText("No homie tags have been used in published Chronicles yet."),
  ).toBeVisible();
  await expect(
    page.getByText("No commentary has been logged yet."),
  ).toBeVisible();
  await page.getByRole("button", { name: "Toggle empty" }).click();
  await expectSizedCharts(page);
  expect(warnings).toEqual([]);
  expect(errors).toEqual([]);
});

test("retains labels and keyboard inspection", async ({ page }) => {
  const { warnings, errors } = await mount(page);
  await expectSizedCharts(page);
  await expect(
    page
      .locator('[data-chart="tcdb-card-traffic-chart"]')
      .getByText("Sent", { exact: true }),
  ).toBeVisible();
  await expect(
    page
      .locator('[data-chart="tcdb-card-traffic-chart"]')
      .getByText("Received", { exact: true }),
  ).toBeVisible();
  await expect(
    page
      .getByTestId("persona-activity-chart")
      .getByText("Week 1", { exact: true }),
  ).toBeVisible();
  await expect(
    page
      .getByTestId("homie-tag-usage-chart")
      .getByText("Homie 1", { exact: true }),
  ).toBeVisible();
  await expect(
    page
      .getByTestId("squad-commentary-chart")
      .getByText("Homie 1", { exact: true }),
  ).toBeVisible();

  for (const id of ["squad-commentary-chart", "homie-tag-usage-chart"]) {
    const row = page.getByTestId(id).getByRole("button").nth(1);
    await row.press("Enter");
    await expect(row).toHaveAttribute("aria-pressed", "true");
  }
  const activity = page.locator('[data-chart="persona-activity-chart"]');
  await activity.getByRole("slider").press("Home");
  await expect(activity.locator("[aria-atomic]")).toContainText("1 Chronicle");
  await activity.getByRole("slider").press("End");
  await expect(activity.locator("[aria-atomic]")).toContainText("partial week");
  expect(warnings).toEqual([]);
  expect(errors).toEqual([]);
  await page.screenshot({
    path: test.info().outputPath("chart-sizing.png"),
    fullPage: true,
  });
});

for (const width of [320, 375, 390, 430, 768, 1280]) {
  test(`traffic fits and remains accessible at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    const { errors } = await mount(page, "?traffic=1");
    const chart = page.locator('[data-chart="tcdb-card-traffic-chart"]');
    await expect
      .poll(() =>
        chart.locator(".recharts-xAxis .recharts-cartesian-axis-tick").count(),
      )
      .toBeGreaterThanOrEqual(3);
    if (width < 768)
      expect(
        await chart
          .locator(".recharts-xAxis .recharts-cartesian-axis-tick")
          .count(),
      ).toBeLessThanOrEqual(5);
    const checkBounds = async () => {
      await expect
        .poll(() =>
          chart.evaluate((node) => node.scrollWidth <= node.clientWidth),
        )
        .toBe(true);
      const labels = await chart
        .locator(".recharts-xAxis .recharts-cartesian-axis-tick text")
        .evaluateAll((nodes) =>
          nodes.map((node) => {
            const r = node.getBoundingClientRect();
            return { left: r.left, right: r.right };
          }),
        );
      for (let i = 1; i < labels.length; i++)
        expect(labels[i].left).toBeGreaterThan(labels[i - 1].right);
      for (const label of labels) {
        expect(label.left).toBeGreaterThanOrEqual(0);
        expect(label.right).toBeLessThanOrEqual(width);
      }
      const bounds = await chart.boundingBox();
      const axisBounds = await chart
        .locator(".recharts-yAxis text")
        .evaluateAll((nodes) =>
          nodes.map((n) => n.getBoundingClientRect().left),
        );
      for (const left of axisBounds)
        expect(left).toBeGreaterThanOrEqual(bounds!.x);
    };
    await checkBounds();
    const select = chart.getByRole("combobox");
    await select.selectOption("2027-01-01");
    await expect(chart.locator("[aria-atomic]")).toContainText(
      "January 1, 2027",
    );
    await expect(chart.locator("[aria-atomic]")).toContainText(
      "Sent: 123456 cards across 2 trades",
    );
    await expect(chart.locator("[aria-atomic]")).toContainText(
      "Received: 98765 cards across 3 trades",
    );
    await select.selectOption("2026-12-27");
    const surface = chart.locator(".recharts-wrapper > svg.recharts-surface");
    const plot = await surface.boundingBox();
    // Select via the wide day column, away from either tiny series marker.
    const sentPoint = chart
      .locator(".recharts-line-dots")
      .first()
      .locator("circle")
      .nth(5);
    const point = await sentPoint.boundingBox();
    await page.touchscreen.tap(
      point!.x + point!.width / 2,
      plot!.y + plot!.height / 2,
    );
    await expect(select).toHaveValue("2027-01-01");
    await select.focus();
    await page.keyboard.press("ArrowDown");
    await expect(select).toHaveValue("2027-01-02");
    await expect(chart.locator("[aria-atomic]")).toContainText(
      "0 cards across 0 trades",
    );
    await chart.getByText("View data", { exact: true }).click();
    await expect(chart.getByRole("listitem")).toHaveCount(10);
    await chart
      .locator("..")
      .screenshot({ path: test.info().outputPath(`traffic-${width}.png`) });
    await page.evaluate(() => {
      document.documentElement.style.fontSize = "32px";
    });
    await checkBounds();
    await page.setViewportSize({ width: 375, height: 900 });
    await expect(
      chart.locator(".recharts-xAxis .recharts-cartesian-axis-tick"),
    ).toHaveCount(3);
    expect(errors).toEqual([]);
  });
}

test("archive chart preserves unknown-day gaps and verified zero values", async ({
  page,
}) => {
  const { warnings, errors } = await mount(page);
  const chart = page.getByTestId("archive-traffic-chart");
  await expect(
    page.locator('[data-chart="archive-traffic-chart"]'),
  ).toContainText("Gaps represent unverified days");
  const curve = chart.locator(".recharts-line .recharts-curve");
  await expect(curve).toHaveAttribute("d", /M.*M/);
  await page.setViewportSize({ width: 320, height: 900 });
  await expect(chart.locator("svg.recharts-surface")).toBeVisible();
  await chart.screenshot({
    path: test.info().outputPath("archive-traffic-320.png"),
  });
  expect(warnings).toEqual([]);
  expect(errors).toEqual([]);
});

for (const width of [320, 390, 1280]) {
  test(`category entry and correction are accessible at ${width}px without a database`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    const { errors } = await mount(page, "?categories=1");
    const search = page.getByRole("searchbox", { name: "Search categories" });
    await search.fill("not-found");
    await expect(
      page.getByText("No categories match your search."),
    ).toBeVisible();
    await page.getByRole("button", { name: "Clear search" }).click();
    await expect(
      page.getByText("Not tracked yet", { exact: true }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
    const add = page.getByRole("button", { name: "Add Snapshot", exact: true });
    await add.click();
    const dialog = page.getByRole("dialog", { name: "Add Snapshot" });
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).not.toBeVisible();
    await expect(add).toBeFocused();
    await add.click();
    const count = page.getByLabel("Owned-card count");
    await count.fill("0");
    await page.getByLabel("TCDb ranking (optional)").fill("1300");
    await page.getByLabel("Difference (optional)").fill("-25");
    await expect(page.getByLabel("Category", { exact: true })).toHaveValue(
      "basketball",
    );
    const bounds = await dialog.boundingBox();
    expect(bounds!.x).toBeGreaterThanOrEqual(0);
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(width);
    let requestBody: unknown;
    await page.route(
      "**/api/cardattack/categories/snapshots",
      async (route) => {
        requestBody = route.request().postDataJSON();
        await route.fulfill({
          status: 409,
          contentType: "application/json",
          body: JSON.stringify({ error: "SNAPSHOT_ALREADY_EXISTS" }),
        });
      },
    );
    await page.getByRole("button", { name: "Save snapshot" }).click();
    await expect(page.getByRole("alert")).toContainText(
      "choose Correct snapshot",
    );
    await expect(count).toHaveValue("0");
    expect(requestBody).toEqual({
      category: "basketball",
      measured_on: "2026-10-25",
      card_count: 0,
      ranking: 1300,
      difference: -25,
    });
    await page.getByRole("button", { name: "Cancel", exact: true }).click();
    await expect(add).toBeFocused();
    const correct = page.getByRole("button", {
      name: "Correct snapshot for 2026-10-20",
    });
    await correct.click();
    await expect(page.getByLabel("Measurement date")).toHaveAttribute(
      "readonly",
      "",
    );
    await page.getByLabel("Owned-card count").fill("12060");
    await expect(page.getByLabel("TCDb ranking (optional)")).toHaveValue(
      "1400",
    );
    await page.getByLabel("TCDb ranking (optional)").fill("1350");
    await expect(page.getByLabel("Difference (optional)")).toHaveValue("-50");
    await page.getByLabel("Difference (optional)").fill("0");
    await page.unroute("**/api/cardattack/categories/snapshots");
    await page.route(
      "**/api/cardattack/categories/snapshots",
      async (route) => {
        expect(route.request().method()).toBe("PATCH");
        requestBody = route.request().postDataJSON();
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ id: "2", status: "ok", freshness: "fresh" }),
        });
      },
    );
    await page.getByRole("button", { name: "Save snapshot" }).click();
    await expect(page.getByRole("dialog")).not.toBeVisible();
    await expect(correct).toBeFocused();
    expect(requestBody).toEqual({
      snapshot_id: "2",
      card_count: 12060,
      ranking: 1350,
      difference: 0,
    });
    await page.screenshot({
      path: test.info().outputPath(`categories-${width}.png`),
    });
    expect(errors).toEqual([]);
  });
}

test("category rankings plot improvement upward and keep unrecorded gaps", async ({
  page,
}) => {
  const { errors } = await mount(page);
  const chart = page.getByTestId("category-ranking-chart");
  await expect(
    page.locator('[data-chart="category-ranking-chart"]'),
  ).toContainText("#1 is best");
  await expect(chart.locator(".recharts-line-curve")).toHaveAttribute(
    "d",
    /M.*M/,
  );
  const dots = chart.locator(".recharts-line-dots circle");
  await expect(dots).toHaveCount(9);
  expect(Number(await dots.first().getAttribute("cy"))).toBeGreaterThan(
    Number(await dots.last().getAttribute("cy")),
  );
  expect(errors).toEqual([]);
});

test("offline chart gallery", async ({ page }) => {
  const dir = path.resolve(".cache/charts");
  await mkdir(dir, { recursive: true });
  const file = path.join(dir, "gallery.html");
  await writeFile(
    file,
    `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Chart gallery | tullyelly</title><style>${css}</style><body data-gallery><div id="root"></div><script>${script.replace(/<\/script/gi, "<\\/script")}</script></body></html>`,
  );
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (["error", "warning"].includes(m.type())) errors.push(m.text());
  });
  await page.goto(pathToFileURL(file).href);
  const homie = page.getByRole("article", { name: "Giannis Antetokounmpo" });
  for (const width of [320, 375, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(homie.locator(".recharts-line-dot")).toHaveCount(12);
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
      .toBe(width);
    await expect
      .poll(() =>
        page
          .locator("[data-chart-plot] svg.recharts-surface")
          .evaluateAll((nodes) =>
            nodes.every(
              (el) =>
                Math.abs(
                  el.getBoundingClientRect().width -
                    el.parentElement!.clientWidth,
                ) < 2,
            ),
          ),
      )
      .toBe(true);
    if (width === 375 || width === 1440)
      await page.screenshot({
        path: path.join(dir, `gallery-${width}.png`),
        fullPage: true,
      });
  }
  await page.setViewportSize({ width: 375, height: 812 });
  const dots = homie.locator(".recharts-line-dot");
  const spacing = () =>
    dots.evaluateAll((nodes) => {
      const [a, b, c] = nodes.map((node) => Number(node.getAttribute("cx")));
      return (b - a) / (c - b);
    });
  await expect.poll(spacing).toBeCloseTo(197 / 8, 1);
  const slider = homie.getByRole("slider");
  await slider.press("Home");
  await expect(homie.locator("[aria-atomic]")).toContainText("921 cards");
  await slider.press("ArrowRight");
  await homie.getByText("Equal spacing").tap();
  await expect.poll(spacing).toBeCloseTo(1);
  await expect(homie.locator("[aria-atomic]")).toContainText("954 cards");
  const trigger = homie.getByRole("button", { name: /Expand/ });
  await trigger.press("Enter");
  const panel = page.getByRole("dialog");
  await expect(panel.locator("[aria-atomic]")).toContainText("954 cards");
  await panel.getByText("Rank", { exact: true }).tap();
  await panel.getByText("View data").tap();
  await expect(panel.locator("li")).toHaveCount(12);
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  const category = page.getByRole("article", {
    name: "Basketball",
    exact: true,
  });
  await category.getByRole("button", { name: "Rank", exact: true }).tap();
  await expect(category.locator(".recharts-line-curve")).toHaveAttribute(
    "d",
    /M.*M/,
  );
  const ranks = category.locator(".recharts-line-dot");
  await expect(ranks).toHaveCount(7);
  expect(Number(await ranks.first().getAttribute("cy"))).toBeGreaterThan(
    Number(await ranks.last().getAttribute("cy")),
  );
  await category.getByRole("slider").press("Home");
  for (let i = 0; i < 4; i++)
    await category.getByRole("slider").press("ArrowRight");
  await expect(category.locator("[aria-atomic]")).toContainText(
    "Rank unrecorded",
  );
  const trade = page.getByRole("article", { name: "TCDb card traffic" });
  await trade.getByRole("button", { name: "Received", exact: true }).tap();
  await expect(trade.locator("[aria-atomic]")).toContainText(
    "Received: 10 cards across 1 trade",
  );
  await expect(trade.locator("[aria-atomic]")).not.toContainText("Sent");
  const archive = page.getByRole("article", { name: "Owner report" });
  await expect(
    page.getByRole("article", { name: "Milwaukee Baseball" }).locator("svg"),
  ).toHaveCount(0);
  await expect(
    page
      .getByRole("article", { name: "Squad commentary" })
      .locator(".recharts-bar-rectangle"),
  ).toHaveCount(6);
  await expect(archive.locator(".recharts-line-dot")).toHaveCount(357);
  await expect(
    page
      .getByRole("article", { name: "Public views" })
      .locator(".recharts-line-dot"),
  ).toHaveCount(81);

  await archive.getByRole("combobox").selectOption("30");
  await archive.getByText("Compare previous").click();
  await expect(archive).toContainText("Previous ·");
  await archive.getByText("Download", { exact: true }).click();
  for (const format of ["CSV", "PNG"]) {
    const download = page.waitForEvent("download", { timeout: 4000 });
    await archive.getByText(format, { exact: true }).click();
    const artifact = await download;
    expect(await artifact.failure()).toBeNull();
    const bytes = await readFile(await artifact.path());
    if (format === "CSV") {
      expect(bytes.toString().split("\r\n")).toHaveLength(31);
      expect(bytes.toString()).toContain("9007199254740993");
    } else expect(bytes.toString("ascii", 1, 4)).toBe("PNG");
  }
  expect(errors).toEqual([]);
});

test("downloads only the visible card series and keeps the selected date", async ({
  page,
}) => {
  await mount(page);
  const chart = page.locator('[data-chart="tcdb-card-traffic-chart"]');
  await chart.getByRole("button", { name: "Received", exact: true }).tap();
  await chart.getByRole("combobox").selectOption("2026-09-04");
  await chart.getByText("Download", { exact: true }).click();
  const download = page.waitForEvent("download", { timeout: 5000 });
  await chart.getByText("CSV", { exact: true }).click();
  const csv = await readFile(await (await download).path(), "utf8");
  expect(csv).toContain("Received");
  expect(csv).not.toContain("Sent");
  expect(csv.split("\r\n")).toHaveLength(11);
  await expect(chart.getByRole("combobox")).toHaveValue("2026-09-04");
  await chart.getByText("Reset", { exact: true }).click();
  await expect(chart.getByRole("combobox")).toHaveValue("2026-09-06");
});
test("archive downloads recover from browser failure without losing focus or selection", async ({
  page,
}) => {
  await mount(page);
  const archive = page.locator('[data-chart="archive-traffic-chart"]');
  await archive.getByRole("slider").press("Home");
  await archive.getByText("Download", { exact: true }).press("Enter");
  await page.evaluate(() => {
    URL.createObjectURL = () => {
      throw Error("Blocked");
    };
  });
  const csv = archive.getByText("CSV", { exact: true });
  await csv.press("Enter");
  await expect(archive).toContainText("Download unavailable");
  await expect(csv).toBeFocused();
  await expect(archive.getByRole("slider")).toHaveValue("0");
});

test("linked Homie details fit the phone with enlarged text", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 840 });
  const { errors } = await mount(page, "?tag-details=1");
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "20px";
  });
  const plot = page.getByTestId("homie-tag-usage-chart");
  await expect(plot.getByRole("link", { name: "#freak" })).toHaveAttribute(
    "href",
    "/cardattack/homies/freak",
  );
  await plot.getByRole("button").nth(1).press("Enter");
  await page.keyboard.press("Tab");
  const link = plot.getByRole("link");
  await expect(link).toBeFocused();
  await expect(link).toHaveText("#homie2");
  await expect(link).toHaveAttribute("href", "/cardattack/homies/homie2");
  await link.click({ trial: true });
  const firstBar = plot.locator(".recharts-bar-rectangle path").first();
  const box = await firstBar.boundingBox();
  if (!box) throw new Error("Missing first bar");
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(link).toHaveText("#freak");
  expect(await plot.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true,
  );
  expect(errors).toEqual([]);
});
test("each migrated view expands and returns focus without losing observations", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  const { errors, warnings } = await mount(page);
  for (const [id] of charts) {
    const root = page.locator(`[data-chart="${id}"]`);
    const expand = root.getByRole("button", { name: /Expand/ });
    await expand.press("Enter");
    const dialog = page.getByRole("dialog");
    await expect(dialog.locator("svg.recharts-surface").first()).toBeVisible();
    await expect
      .poll(() =>
        dialog.evaluate((node) => node.scrollWidth <= node.clientWidth),
      )
      .toBe(true);
    await dialog.getByText("View data", { exact: true }).click();
    await expect(dialog.getByRole("listitem").first()).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(expand).toBeFocused();
  }
  expect(errors).toEqual([]);
  expect(warnings).toEqual([]);
});

for (const route of ["homies", "clans", "set-collector"]) {
  test("directory overview " + route, async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    const { errors } = await mount(page, "cardattack/" + route);
    await expect(page.locator("h1")).toHaveCount(1);
    await page.waitForSelector(".recharts-bar-rectangle path");
    const details = page.locator("[data-overview-details]");
    await expect(details).toHaveCount(1);
    const plot = page.locator("[data-chart-plot]");
    const initial = await details.innerText();
    if (route === "homies") {
      await expect(
        page.getByText("Chronicle mentions", { exact: true }),
      ).toBeVisible();
      await expect(
        page.getByText("Homie mentions", { exact: true }),
      ).toHaveCount(0);
    }
    if (route === "clans")
      await expect(details).toContainText(
        "20 mentions across 10 published Chronicles",
      );
    await expect(page.getByText("Download", { exact: true })).toBeHidden();
    await expect(page.getByText("View data", { exact: true })).toBeHidden();
    const folder = ".cache/charts/directories";
    await mkdir(folder, { recursive: true });
    for (const width of [1366, 390, 768, 320]) {
      await page.setViewportSize({ width, height: width === 1366 ? 768 : 844 });
      await page.evaluate(() => document.fonts.ready);
      const bars = page.locator("[data-chart-plot] button:visible");
      await expect(bars).toHaveCount(width >= 768 ? 10 : 5);
      await page.evaluate(
        () =>
          new Promise<void>((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
          ),
      );
      const positions = await page.evaluate(() => {
        const rect = (selector: string) =>
          document.querySelector(selector)!.getBoundingClientRect();
        const chart = rect("[data-chart-plot]");
        const summary = rect("[data-overview-details]");
        const stats = rect("dl");
        return {
          width: chart.width,
          belowStats:
            summary.top >= stats.bottom && summary.right <= chart.left,
          belowChart: summary.top >= chart.bottom,
        };
      });
      if (width === 1366) {
        console.log(route, positions);
        expect(positions.belowStats).toBe(true);
        if (route === "clans") {
          await expect(details.getByRole("link")).toHaveText("Milwaukee Bucks");
          const controls = page.locator("[data-directory-controls]");
          const top = (await controls.boundingBox())!.y;
          await bars.nth(1).click();
          await expect(details).toContainText("Green Bay Packers");
          expect((await controls.boundingBox())!.y).toBe(top);
          await bars.first().click();
        }
        if (route === "homies") expect(positions.width).toBeLessThan(672);
        {
          const first = await bars.first().boundingBox();
          const sixth = await bars.nth(5).boundingBox();
          expect(sixth?.y).toBe(first?.y);
          expect(sixth!.x).toBeGreaterThan(first!.x);
        }
      } else expect(positions.belowChart).toBe(true);
      if (width === 1366 || width === 390)
        await page.screenshot({
          path: folder + "/" + route + "-" + width + ".png",
          fullPage: false,
        });
      if (width === 1366) {
        for (const selector of [
          "input:visible",
          "select:visible:not(nav select)",
          "tbody tr:visible",
        ]) {
          const targets = page.locator(selector);
          const boxes = await targets.evaluateAll(
            (els, first) =>
              els
                .slice(0, first ? 1 : els.length)
                .map((el) => Math.round(el.getBoundingClientRect().bottom)),
            selector.startsWith("tbody"),
          );
          console.log(route, selector, boxes);
          expect(boxes.length).toBeGreaterThan(0);
          expect(Math.max(...boxes)).toBeLessThanOrEqual(768);
        }
      }
      if (width === 320)
        await page.evaluate(() => {
          document.documentElement.style.fontSize = "20px";
        });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
    }
    const url = page.url();
    await plot.getByRole("button").nth(1).tap();
    expect(await details.innerText()).not.toBe(initial);
    await plot.getByRole("button").first().press("Enter");
    await expect(plot.getByRole("button").first()).toBeFocused();
    expect(await details.innerText()).toBe(initial);
    expect(page.url()).toBe(url);
    if (route !== "clans") {
      const stats = await page.locator("dl").first().innerText();
      const search = page.locator("input:visible").first();
      await search.fill("zz-no-match");
      await expect(page.locator("tbody tr a")).toHaveCount(0);
      expect(await page.locator("dl").first().innerText()).toEqual(stats);
      await search.fill("");
      await expect(page.locator("tbody tr a").first()).toBeAttached();
    }
    {
      const open = page.getByRole("button", { name: /All 10/ });
      await open.tap();
      const dialog = page.getByRole("dialog");
      await dialog.locator("[aria-pressed]").nth(9).press("Enter");
      await expect(dialog.locator("[data-overview-details]")).toContainText(
        route === "clans"
          ? "Miami Heat"
          : route === "homies"
            ? "Unranked"
            : "10 cards",
      );
      await dialog.getByText("View data", { exact: true }).click();
      await expect(dialog.getByRole("listitem")).toHaveCount(10);
      await dialog.getByText("Download", { exact: true }).click();
      for (const format of ["CSV", "PNG"]) {
        const download = page.waitForEvent("download", { timeout: 5000 });
        await dialog.getByText(format, { exact: true }).click();
        const bytes = await readFile(await (await download).path());
        if (format === "CSV")
          expect(bytes.toString().split("\r\n")).toHaveLength(11);
        else expect(bytes.toString("ascii", 1, 4)).toBe("PNG");
      }
      await page.keyboard.press("Escape");
      await expect(open).toBeFocused();
      await expect(
        page.locator("[data-chart-plot] [aria-pressed=true]:visible"),
      ).toContainText(
        route === "clans"
          ? "Miami Heat"
          : route === "homies"
            ? "Damian"
            : "10 cards",
      );
      if (route === "homies")
        await expect(
          page.getByRole("link", { name: "#damian-lillard" }),
        ).toHaveAttribute("href", "/cardattack/homies/damian-lillard");
    }
    expect(errors).toEqual([]);
  });
}

test("Set Collector shares the page and keeps its overview through history", async ({
  page,
}) => {
  const { errors } = await mount(page, "cardattack/set-collector");
  await page.evaluate(() =>
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (url: string) => {
          document.body.dataset.copied = url;
        },
      },
    }),
  );
  const stats = page.locator("dl").first();
  const totals = await stats.innerText();
  await page.getByRole("button", { name: "Next page" }).click();
  await expect(page).toHaveURL(/page=2/);
  const detail = page.locator("tbody a").first();
  await expect(detail).toHaveAttribute("href", /returnTo=.*page%3D2/);
  await page.getByRole("button", { name: "Share this view" }).click();
  await expect(page.locator("body")).toHaveAttribute(
    "data-copied",
    /set-collector.*page=2/,
  );
  const filter = page.getByLabel("Filter tracked sets by category");
  await filter.selectOption("basketball");
  await expect(page).toHaveURL(/category=basketball/);
  await page.goBack();
  await expect(page).toHaveURL(/page=2/);
  await expect(filter).toHaveValue("");
  await page.goForward();
  await expect(filter).toHaveValue("basketball");
  expect(await stats.innerText()).toEqual(totals);
  expect(errors).toEqual([]);
});

test("Set Collector opens the global bucket once from expansion and restores the prior view", async ({
  page,
}) => {
  const before =
    "cardattack/set-collector?q=Upper&category=basketball&sort=year&pageSize=50&page=3";
  await page.setViewportSize({ width: 390, height: 844 });
  const { errors } = await mount(page, before);
  const totals = await page.locator("dl").first().innerText();
  await page.getByRole("button", { name: /All 10/ }).tap();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: /10 cards 2 sets/ }).tap();
  expect(page.url()).toContain(before);
  await dialog.getByText("View all matching sets").tap();
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/sort=year&pageSize=50&missing=10$/);
  await expect(page.getByText("2 tracked sets", { exact: true })).toBeVisible();
  await expect(page.locator("tbody a").first()).toHaveAttribute(
    "href",
    /missing%3D10/,
  );
  await page.goBack();
  expect(page.url()).toContain(before);
  await page.goForward();
  await page.getByRole("button", { name: "Clear filters" }).click();
  expect(page.url()).not.toContain("missing=");
  expect(await page.locator("dl").first().innerText()).toBe(totals);
  expect(errors).toEqual([]);
});
