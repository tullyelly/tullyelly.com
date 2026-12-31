import { fixtureOptions } from "./fixture-options";
import { readFileSync, readdirSync } from "node:fs";
import { test, expect, type Page } from "@playwright/test";
import path from "node:path";

let script: string;
let css: string;
test.beforeAll(async () => {
  const { build } = await import("vite");
  const { default: tailwind } = await import("@tailwindcss/postcss");

  const stories = ["lost", "madvillainy", "i-got-next", "manager"].map(
    (slug) => {
      const {
        title,
        url,
        date,
        summary,
        passages,
        tags,
        personTagUsages,
        clanTagUsages,
        resolvedAlterEgo,
        infinityStone,
      } = JSON.parse(
        readFileSync(
          ".contentlayer/generated/Post/chronicles__" + slug + ".mdx.json",
          "utf8",
        ),
      );
      return {
        slug,
        title,
        url,
        date,
        summary,
        passages,
        tags,
        personTagUsages,
        clanTagUsages,
        resolvedAlterEgo,
        infinityStone,
      };
    },
  );
  const slides = (
    JSON.parse(readFileSync("lib/images/optimus-images-manifest.json", "utf8"))
      .images as { src: string }[]
  )
    .filter((i) => i.src.includes("/madvillainy/859536/"))
    .map((i, n) => ({ ...i, alt: "Trade photo " + (n + 1) }));

  const dir = ".contentlayer/generated/Post/";
  const posts = readdirSync(dir)
    .filter((f) => f.endsWith(".mdx.json"))
    .map((f) => JSON.parse(readFileSync(dir + f, "utf8")))
    .filter(
      (p) =>
        !p.draft &&
        (p.tags?.includes("freak") ||
          ["vomitspit", "lost", "giannis-lovefest"].includes(p.slug)),
    )
    .map(
      ({
        title,
        slug,
        date,
        url,
        summary,
        tags,
        personTagUsages,
        clanTagUsages,
        resolvedAlterEgo,
        passages,
        infinityStone,
      }) => ({
        title,
        slug,
        date,
        url,
        summary,
        tags,
        personTagUsages,
        clanTagUsages,
        resolvedAlterEgo,
        passages,
        infinityStone,
      }),
    );

  const result = await build({
    ...fixtureOptions,
    css: { postcss: { plugins: [tailwind()] } },
    resolve: {
      alias: {
        "next/image": path.resolve("tests/browser/fixtures/next-image.ts"),

        ...Object.fromEntries(
          [
            "server-only",
            "@/lib/seo/factories",
            "@/lib/tags-server",
            "@/lib/identity-server",
            "@/lib/collection-motivations",
            "@/lib/tag-aliases-server",
            "@/lib/menu/getMenu",
            "@/lib/blog",
            "@/lib/db",
            "@/lib/env",
            "@/lib/set-collector-content",
            "@/lib/tcdb-trade-db",
            "@/lib/tcdb-trade-partners-db",
            "@/lib/bricks-content",
            "@/lib/lcs-content",
            "@/lib/usps-content",
            "@/lib/volleyball-tournament-db",
            "@/lib/review-content",
            "@/lib/scrolls",
          ].map((id) => [
            id,
            path.resolve("tests/browser/fixtures/search-data.ts"),
          ]),
        ),

        "contentlayer/generated": path.resolve(
          "tests/browser/fixtures/story-posts.ts",
        ),
        ...(process.env.FACELIFT_BASELINE_DIR
          ? Object.fromEntries(
              [
                "app/cardattack/homies/_components/HomieDirectory",
                "components/tcdb/RankingDetailPage",
                "app/shaolin/_components/ChronicleListClient",
              ].map((module) => [
                `@/${module}`,
                path.join(process.env.FACELIFT_BASELINE_DIR!, `${module}.tsx`),
              ]),
            )
          : {}),
        "@/lib/cn": path.resolve("app/lib/cn.ts"),
        "next-auth/react": path.resolve(
          "tests/browser/fixtures/navigation-session.ts",
        ),
        "next/navigation": path.resolve(
          "tests/browser/fixtures/directory-navigation.ts",
        ),
        "@": process.cwd(),
        "@ui": path.resolve("components/ui"),
      },
    },
    esbuild: { jsx: "automatic" },
    define: {
      STORY_FIXTURE: JSON.stringify(stories),
      SLIDES: JSON.stringify(slides),

      SEARCH_POSTS: JSON.stringify(posts),

      "process.env.NODE_ENV": JSON.stringify("production"),
      "process.env": "{}",
    },
    build: {
      write: false,
      lib: {
        entry: path.resolve("tests/browser/fixtures/directory.tsx"),
        name: "Directory",
        formats: ["iife"],
      },
    },
  });
  const bundle = Array.isArray(result) ? result[0] : result;
  if (!("output" in bundle)) throw new Error("Missing fixture bundle");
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
async function mount(page: Page, query = "", origin = "http://directory.test") {
  await page.route(origin + "/**", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Directory</title><style>${css}</style><div id="root"></div><script>${script}</script></html>`,
    }),
  );
  await page.goto(`${origin}/${query}`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
}
test("reload, search, sort, page size and browser history preserve public state", async ({
  page,
}) => {
  await mount(page, "?page=2");
  await expect(page.locator("#results li").first()).toHaveText("Homie 26");
  await page.getByRole("searchbox").fill("Homie");
  await expect(page).not.toHaveURL(/page=2/);
  await page.getByLabel("Sort", { exact: true }).selectOption("reverse");
  await expect(page.locator("#results li").first()).toHaveText("Homie 60");
  await page.getByRole("button", { name: "Next page" }).click();
  await expect(page.locator("#results li").first()).toHaveText("Homie 35");
  await page.goBack();
  await expect(page.locator("#results li").first()).toHaveText("Homie 60");
  await page.goForward();
  await expect(page.locator("#results li").first()).toHaveText("Homie 35");
  await page.reload();
  await expect(page.getByRole("searchbox")).toHaveValue("Homie");
  await expect(page.locator("#results li").first()).toHaveText("Homie 35");
  await page.getByLabel("Rows per page").selectOption("50");
  await expect(page.locator("#results li")).toHaveCount(50);
  await expect(page.locator("#results li").first()).toHaveText("Homie 60");
  await page.getByRole("searchbox").fill("missing");
  await expect(page.getByRole("heading", { name: "No matches" })).toBeVisible();
  await page.getByRole("button", { name: "Reset search" }).click();
  await expect(page.locator("#results li")).toHaveCount(50);
});
for (const width of [375, 768, 1440])
  test(`responsive layouts and state headings at ${width}px`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height: 1000 });
    await mount(page, "?page=999&sort=invalid&pageSize=bad");
    await expect(page.locator("#results li").first()).toHaveText("Homie 51");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect(
      page.getByRole("navigation", { name: "On this page" }),
    ).toBeVisible();
    await page.screenshot({
      path: info.outputPath(`directory-${width}.png`),
      fullPage: true,
    });
  });

for (const width of [375, 1440])
  test(`Homie directory and profile return at ${width}px`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height: 1000 });
    await mount(page);
    await page.goto(
      "http://directory.test/cardattack/homies?q=greek&sort=name",
    );
    await expect(page.getByRole("searchbox")).toHaveValue("greek");
    await expect(page.getByRole("status").first()).toContainText("1 homie");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: info.outputPath(`homies-${width}.png`),
      fullPage: true,
    });
    await page
      .getByRole("link", {
        name: "Giannis Antetokounmpo with a very long display name",
        exact: true,
      })
      .click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "Giannis",
    );
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: info.outputPath(`homie-detail-${width}.png`),
      fullPage: true,
    });
    await page
      .getByRole("link", { name: "Back to homies", exact: true })
      .click();
    await expect(page.getByRole("searchbox")).toHaveValue("greek");
    await expect(page.getByLabel("Sort homies")).toHaveValue("name");
  });

for (const width of [375, 1440])
  test(`Clan server-query fixture and multi-sport profile at ${width}px`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height: 1000 });
    await mount(page);
    await page.goto("http://directory.test/cardattack/clans?q=bucks");
    await page.getByLabel("Filter by sport").selectOption("basketball");
    await expect(page).toHaveURL(/sport=basketball/);
    await page.getByLabel("Sort clans").selectOption("rank");
    await expect(page).toHaveURL(/sort=rank/);
    await page.screenshot({
      path: info.outputPath(`clans-${width}.png`),
      fullPage: true,
    });
    await page
      .getByRole("link", { name: "View TCDB details for Milwaukee Bucks" })
      .click();
    await expect(
      page.getByRole("heading", { name: "Basketball", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Football", exact: true }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: info.outputPath(`clan-detail-${width}.png`),
      fullPage: true,
    });
    await page.getByRole("link", { name: "Back to clans" }).click();
    await expect(page.getByLabel("Filter by sport")).toHaveValue("basketball");
    await expect(page.getByLabel("Sort clans")).toHaveValue("rank");
    await page.goBack();
    await expect(
      page.getByRole("heading", { name: "Football", exact: true }),
    ).toBeVisible();
  });

for (const width of [375, 1440]) {
  test(`Fam aliases, pagination, embedded detail and return at ${width}px`, async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width, height: 900 });
    await mount(page, "unclejimmy/fam?page=2");
    await expect(
      page.getByRole("heading", { name: "Fam 30", exact: true }),
    ).toBeVisible();
    await page.getByRole("searchbox").fill("bonnie");
    await page
      .getByRole("combobox", { name: "Sort Fam" })
      .selectOption("name-desc");
    await page.getByRole("link", { name: /Bonnibel/ }).click();
    await expect(page.getByTitle("Family document fixture")).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: testInfo.outputPath(`fam-${width}.png`),
      fullPage: true,
    });
    await page.getByRole("link", { name: "Back to Fam" }).click();
    await expect(page.getByRole("searchbox")).toHaveValue("bonnie");
    await expect(page.getByRole("combobox", { name: "Sort Fam" })).toHaveValue(
      "name-desc",
    );
    await page.getByRole("button", { name: "Clear filters" }).click();
    await expect(page.getByRole("searchbox")).toHaveValue("");
  });
  test(`Volleyball search, detail and return at ${width}px`, async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width, height: 900 });
    await mount(page, "unclejimmy/squad/volleyball?page=2");
    await page.getByRole("searchbox").fill("Tournament 01");
    await page
      .getByRole("combobox", { name: "Sort tournaments" })
      .selectOption("name");
    await expect(
      page.getByText("Not tracked").filter({ visible: true }).first(),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: testInfo.outputPath(`volleyball-${width}.png`),
      fullPage: true,
    });
    await page
      .getByRole("link", { name: "Tournament 01" })
      .filter({ visible: true })
      .click();
    await page.getByRole("link", { name: "Back to tournaments" }).click();
    await expect(page.getByRole("searchbox")).toHaveValue("Tournament 01");
  });
}

for (const width of [375, 1440]) {
  test(`Crates filtering, unclassified artist and source return at ${width}px`, async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width, height: 900 });
    await mount(page, "theabbott/crates?page=2");
    await page.getByRole("searchbox").fill("unclassified");
    await page
      .getByRole("combobox", { name: "Appearance type" })
      .selectOption("video");
    await page
      .getByRole("combobox", { name: "Sort music" })
      .selectOption("title");
    await expect(page.getByText("1 appearance", { exact: true })).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: testInfo.outputPath(`crates-${width}.png`),
      fullPage: true,
    });
    await page.getByRole("link", { name: /An unclassified artist/ }).focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/shaolin\/tags\/unclassified-artist/);
    await page.getByRole("link", { name: "Back to Crates" }).click();
    await expect(page.getByRole("searchbox")).toHaveValue("unclassified");
    await page
      .getByRole("link", { name: "Source Chronicle 1", exact: true })
      .click();
    await page.getByRole("link", { name: "Back to Crates" }).click();
    await expect(
      page.getByRole("combobox", { name: "Appearance type" }),
    ).toHaveValue("video");
    await page.getByRole("searchbox").fill("not-found-xyz");
    await expect(
      page.getByRole("heading", { name: "No music matches these filters." }),
    ).toBeVisible();
  });
}

for (const width of [375, 1440]) {
  test(`Category URL state, zero measurement and return at ${width}px`, async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width, height: 900 });
    await mount(page, "cardattack/categories?page=2");
    await page.getByRole("searchbox").fill("Category 01");
    await page
      .getByRole("combobox", { name: "Sort categories" })
      .selectOption("date");
    await page.getByRole("link", { name: "Category 01" }).click();
    await expect(page.getByText("Nov 28, 2026: 0 cards")).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: testInfo.outputPath(`category-${width}.png`),
      fullPage: true,
    });
    await page.getByRole("link", { name: "Back to categories" }).click();
    await expect(page.getByRole("searchbox")).toHaveValue("Category 01");
    await expect(
      page.getByRole("combobox", { name: "Sort categories" }),
    ).toHaveValue("date");
  });
  test(`Set controls, unknown progress and detail return at ${width}px`, async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width, height: 900 });
    await mount(page, "cardattack/set-collector");
    await expect(
      page.getByText("No snapshot yet").filter({ visible: true }),
    ).toBeVisible();
    await page
      .getByRole("combobox", { name: "Filter tracked sets by category" })
      .selectOption("non-sport");
    await page.getByRole("searchbox").fill("Set 01");
    await page
      .getByRole("link", { name: "Set 01", exact: true })
      .filter({ visible: true })
      .click();
    await expect(page.getByRole("heading", { name: "Set 01" })).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Snapshot History" }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: testInfo.outputPath(`set-${width}.png`),
      fullPage: true,
    });
    await page.getByRole("link", { name: /Back to Set Collector/ }).click();
    await expect(page.getByRole("searchbox")).toHaveValue("Set 01");
    await expect(
      page.getByRole("combobox", { name: "Filter tracked sets by category" }),
    ).toHaveValue("non-sport");
  });
}

for (const width of [375, 1440]) {
  for (const route of [
    "cardattack/lcs",
    "cardattack/usps",
    "unclejimmy/bricks",
    "unclejimmy/call-a-save-point",
    "unclejimmy/golden-age",
    "unclejimmy/table-schema",
  ]) {
    test(`${route} configured tracker return at ${width}px`, async ({
      page,
    }, testInfo) => {
      await page.setViewportSize({ width, height: 900 });
      await mount(page, `${route}?page=2`);
      await page.getByRole("searchbox").fill("Fixture 01");
      const sort = page.getByRole("combobox", { name: /^Sort / });
      await sort.selectOption(
        route.includes("lcs") ||
          route.includes("usps") ||
          route.includes("bricks")
          ? "name"
          : "a-z",
      );
      await expect(
        page
          .getByRole("link", { name: "Fixture 01", exact: true })
          .filter({ visible: true }),
      ).toBeVisible();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await page.screenshot({
        path: testInfo.outputPath(`tracker-${width}.png`),
        fullPage: true,
      });
      await page
        .getByRole("link", { name: "Fixture 01", exact: true })
        .filter({ visible: true })
        .click();
      await expect(
        page.getByRole("heading", { name: "Chronicle Feed" }),
      ).toBeVisible();
      await page.getByRole("link", { name: /Back to directory/ }).click();
      await expect(page.getByRole("searchbox")).toHaveValue("Fixture 01");
      await page.getByRole("button", { name: "Clear filters" }).click();
      await expect(page.getByRole("searchbox")).toHaveValue("");
    });
  }
}

for (const width of [375, 1440]) {
  test(`Trade and partner stateful journeys at ${width}px`, async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width, height: 900 });
    await mount(page, "cardattack/tcdb-trades?page=2");
    await page.getByRole("searchbox").fill("Partner 01");
    await page
      .getByRole("combobox", { name: "Filter TCDb trades by status" })
      .selectOption("Completed");
    await page
      .getByRole("link", { name: "Partner 01", exact: true })
      .filter({ visible: true })
      .click();
    await page
      .getByRole("link", { name: "Back to trades", exact: true })
      .click();
    await expect(page.getByRole("searchbox")).toHaveValue("Partner 01");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: testInfo.outputPath(`trades-${width}.png`),
      fullPage: true,
    });
    await page.goto(
      "http://directory.test/cardattack/tcdb-trade-partners?recognition=hall-of-fame&page=2",
    );
    await page.getByRole("searchbox").fill("Partner 01");
    await page
      .getByRole("link", { name: "Partner 01", exact: true })
      .filter({ visible: true })
      .click();
    await page.getByRole("link", { name: "Back to directory" }).click();
    await expect(
      page.getByRole("combobox", {
        name: "Filter trade partners by recognition",
      }),
    ).toHaveValue("hall-of-fame");
  });
  test(`Hall of Fame induction view and set return at ${width}px`, async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width, height: 900 });
    await mount(page, "cardattack/hof");
    await page
      .getByRole("combobox", { name: "Hall of Fame view" })
      .selectOption("inductions");
    await page.getByRole("searchbox").fill("Set 01");
    await page.reload();
    await expect(
      page.getByRole("combobox", { name: "Hall of Fame view" }),
    ).toHaveValue("inductions");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: testInfo.outputPath(`hof-${width}.png`),
      fullPage: true,
    });
    await page
      .getByRole("link", { name: "Set 01", exact: true })
      .filter({ visible: true })
      .click();
    await page.getByRole("link", { name: "Back to Hall of Fame" }).click();
    await expect(page.getByRole("searchbox")).toHaveValue("Set 01");
  });
}

for (const width of [375, 1440]) {
  test(`archive search, tag return and history at ${width}px`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height: 1000 });
    await mount(page, "shaolin?page=2");
    await page.getByRole("searchbox").fill("Archive Chronicle");
    await expect(page).not.toHaveURL(/page=2/);
    await page.getByRole("button", { name: "Next page" }).click();
    await page
      .getByRole("link", { name: "Archive Chronicle 19", exact: true })
      .filter({ visible: true })
      .click();
    await page.getByRole("link", { name: "Back to Chronicles" }).click();
    await expect(page).toHaveURL(/page=2/);
    await page.reload();
    await expect(page.getByRole("searchbox")).toHaveValue("Archive Chronicle");
    await page
      .getByRole("link", { name: "#archive-tag", exact: true })
      .filter({ visible: true })
      .first()
      .click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "#archive-tag",
    );
    await page.getByRole("link", { name: "Back to Chronicles" }).click();
    await page.getByRole("searchbox").fill("absent");
    await page.getByRole("button", { name: "Clear filters" }).click();
    await expect(page.getByRole("searchbox")).toHaveValue("");
    await page.screenshot({
      path: info.outputPath(`archives-${width}.png`),
      fullPage: true,
    });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.goto("http://directory.test/shaolin/tags?q=Authored");
    await page
      .getByRole("link", { name: "Fam page" })
      .filter({ visible: true })
      .click();
    await page.getByRole("link", { name: "Back to tag directory" }).click();
    await expect(page.getByRole("searchbox")).toHaveValue("Authored");
  });
  test(`scroll server controls and safe detail return at ${width}px`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height: 1000 });
    await mount(page, "mark2/shaolin-scrolls");
    await page.getByRole("searchbox").fill("Release");
    await page
      .getByRole("combobox", { name: "Sort scrolls" })
      .selectOption("semver:asc");
    await page.getByRole("button", { name: "Search", exact: true }).click();
    await page.getByRole("button", { name: "Next page" }).click();
    await expect(page).toHaveURL(/page=2/);
    await page
      .getByRole("link", { name: "View release 26 details" })
      .filter({ visible: true })
      .click();
    await page.getByRole("link", { name: "Back to Shaolin Scrolls" }).click();
    await expect(page).toHaveURL(/page=2/);
    await expect(page.getByRole("searchbox")).toHaveValue("Release");
    await page.screenshot({
      path: info.outputPath(`scrolls-${width}.png`),
      fullPage: true,
    });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  });
}

for (const width of [375, 1440]) {
  test(`persona discovery and navigation overlays at ${width}px`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height: 1000 });
    await mount(page, "navigation-fixture");
    const apps = page.getByRole("navigation", {
      name: "cardattack applications",
    });
    await expect(apps.getByRole("link", { name: /Homies/ })).toHaveAttribute(
      "href",
      "/cardattack/homies",
    );
    await expect(
      apps.getByRole("link", { name: "Homies", exact: true }),
    ).toHaveAccessibleDescription("Players on the cards");
    await expect(page.getByRole("link", { name: /^admin$/i })).toHaveCount(0);
    if (width < 768) {
      await page.getByTestId("nav-mobile-trigger").click();
      await page.getByRole("button", { name: /Trading cards/ }).click();
      await expect(
        page.getByRole("dialog").getByText("Local Card Shops", { exact: true }),
      ).toBeVisible();
      await expect(
        page
          .getByRole("dialog")
          .getByText("Players on the cards", { exact: true }),
      ).toBeVisible();
      const playerLink = page.getByRole("dialog").getByRole("link", {
        name: "Homies",
        exact: true,
      });
      await expect(playerLink).toHaveAccessibleDescription(
        "Players on the cards",
      );
      await playerLink.evaluate((el) => el.scrollIntoView({ block: "center" }));
      await page.screenshot({
        path: info.outputPath(`navigation-${width}.png`),
        fullPage: true,
      });
      await page.getByRole("button", { name: "Close menu" }).click();
      await expect(page.getByRole("dialog")).toHaveCount(0);
    } else {
      const menu = page.getByTestId("nav-desktop-menu");
      await menu.focus();
      await page.keyboard.press("Enter");
      await page.getByTestId("topic-cardattack").click();
      await expect(
        page
          .getByRole("link", { name: "Local Card Shops", exact: true })
          .first(),
      ).toBeVisible();
      await expect(
        page
          .getByRole("dialog")
          .getByText("Players on the cards", { exact: true }),
      ).toBeVisible();
      await page.screenshot({
        path: info.outputPath(`navigation-${width}.png`),
        fullPage: true,
      });
      await page.keyboard.press("Escape");
      await expect(menu).toBeFocused();
    }
    await page.getByRole("button", { name: "Search applications" }).focus();
    await page.keyboard.press("Control+k");
    await page.getByPlaceholder(/find a page/i).fill("Homies");
    await expect(
      page.getByRole("option", { name: "Homies cardattack", exact: true }),
    ).toHaveCount(1);
    await expect(
      page.getByRole("option", { name: "Homies theabbott", exact: true }),
    ).toHaveCount(1);
    await page.keyboard.press("Escape");
    await expect(
      page.getByRole("button", { name: "Search applications" }),
    ).toBeFocused();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await apps.getByRole("link", { name: /Homies/ }).click();
    await expect(page).toHaveURL(/cardattack\/homies/);
    await page.goBack();
    await expect(apps).toBeVisible();
  });
}

for (const width of [375, 1440]) {
  test(`visual comparison at ${width}px`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 1000 });
    await mount(page, "cardattack/homies");
    await page.screenshot({ path: info.outputPath(`homies-${width}.png`) });
    await page.goto("http://directory.test/cardattack/homies/homie-1");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.screenshot({ path: info.outputPath(`profile-${width}.png`) });
    await page.goto("http://directory.test/shaolin");
    await expect(page.getByRole("searchbox")).toBeVisible();
    await page.screenshot({ path: info.outputPath(`chronicles-${width}.png`) });
  });
}

for (const width of [320, 768]) {
  test(`reflow across route families at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 });
    await mount(page, "cardattack/homies/homie-1");
    for (const route of [
      "cardattack/homies/homie-1",
      "unclejimmy/fam",
      "theabbott/crates",
      "shaolin",
      "mark2/shaolin-scrolls",
    ]) {
      await page.goto(`http://directory.test/${route}`);
      await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
    }
  });
}

for (const width of [390, 1440]) {
  test("Follow the story at " + width, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 844 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    const check = async (name: string) => {
      expect(
        await page.evaluate(
          () =>
            document.documentElement.scrollWidth <= innerWidth &&
            new Set(Array.from(document.querySelectorAll("[id]"), (e) => e.id))
              .size === document.querySelectorAll("[id]").length,
        ),
      ).toBe(true);
      await page.screenshot({
        path: info.outputPath(name + "-" + width + ".png"),
      });
    };
    await mount(page, "shaolin?alterEgo=cardattack");
    const jump = page
      .getByRole("link", { name: /Jump to cardattack/ })
      .filter({ visible: true });
    await jump.focus();
    await check("archive");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/returnTo=.*#release-section-3$/);
    await page.reload();
    const atSection = async (n: number) =>
      expect
        .poll(async () =>
          Math.abs(
            (await page
              .locator("#release-section-" + n)
              .evaluate((el) => el.getBoundingClientRect().top)) - 52,
          ),
        )
        .toBeLessThan(3);
    await atSection(3);
    await page.getByText("In this Chronicle", { exact: true }).focus();
    await page.keyboard.press("Enter");
    await check("contents");
    await page.getByRole("link", { name: /880998/ }).focus();
    await page.keyboard.press("Enter");
    await atSection(4);
    await page.getByRole("link", { name: /Visit 2001/ }).click();
    const original = page.getByRole("link", { name: /lost.*880998/ });
    await original.focus();
    await check("set");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/lost#release-section-4$/);
    await atSection(4);
    await page.goBack();
    await expect(original).toBeVisible();
    await page.goForward();
    await expect(page).toHaveURL(/lost#release-section-4$/);
    await page.goto(
      "http://directory.test/shaolin/tags/archive-tag?alterEgo=cardattack",
    );
    await expect(jump).toHaveAttribute(
      "href",
      /returnTo=.*archive-tag.*#release-section-3/,
    );
    await page.goto("http://directory.test/cardattack/set-collector");
    await page.getByRole("searchbox").fill("2001 Upper Deck");
    await page
      .getByRole("link", { name: "2001 Upper Deck", exact: true })
      .filter({ visible: true })
      .click();
    await original.click();
    await atSection(4);
    await page.goBack();
    await page.getByRole("link", { name: /Back to Set Collector/ }).click();
    await expect(page.getByRole("searchbox")).toHaveValue("2001 Upper Deck");
  });
}

for (const width of [375, 1440]) {
  test(`one reset restores the complete view with Back at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 850 });
    await mount(
      page,
      "cardattack/set-collector?q=missing&category=basketball&sort=progress&page=2&pageSize=50&other=keep#results",
    );
    const previous = page.url();
    await expect(
      page
        .getByText("No tracked sets match these filters.")
        .filter({ visible: true }),
    ).toBeVisible();
    const clear = page.getByRole("button", { name: "Clear filters" });
    await clear.press("Enter");
    await expect(page).toHaveURL(/\?pageSize=50&other=keep#results$/);
    await page.goBack();
    await expect(page).toHaveURL(previous);
    await expect(clear).toBeVisible();
    await page.goForward();
    await expect(clear).toHaveCount(0);
  });
}

test("page jump waits for submission and follows browser history", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 850 });
  await mount(page, "?sort=reverse");
  await page.evaluate(() => (document.documentElement.style.fontSize = "125%"));
  const jump = page.getByLabel("Go to page");
  await jump.fill("4");
  await jump.press("Enter");
  await expect(page).not.toHaveURL(/page=/);
  await jump.fill("3");
  await expect(page).not.toHaveURL(/page=/);
  await jump.press("Enter");
  await expect(page).toHaveURL(/sort=reverse&page=3/);
  await page.goBack();
  await expect(page).toHaveURL(/sort=reverse$/);
  await page.getByRole("searchbox").fill("missing");
  await expect(jump).toHaveCount(0);
});

test("Clans commits just the submitted server page", async ({ page }) => {
  await mount(page, "cardattack/clans?q=league&sort=rank");
  await page.getByLabel("Go to page").fill("5");
  await page.getByRole("button", { name: "Go", exact: true }).click();
  await expect(page).toHaveURL(/q=league&sort=rank&page=5/);
  await expect(page.getByText("Page 5 of 5", { exact: false })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/q=league&sort=rank$/);
});

for (const width of [390, 1440]) {
  test(`share applied public controls into an independent browser at ${width}px`, async ({
    page,
    browser,
  }, info) => {
    await page.setViewportSize({ width, height: 900 });
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "share", {
        value: async ({ url }: ShareData) => {
          document.body.dataset.shared = url;
        },
      });
    });
    const fresh = await browser.newPage({
      viewport: { width: width === 390 ? 1440 : 390, height: 900 },
    });
    try {
      for (const path of [
        "cardattack/set-collector?category=basketball&sort=progress",
        "shaolin?sort=oldest&alterEgo=mark2",
        "cardattack/clans?q=league&sort=rank&page=3",
        "theabbott/crates?sort=title",
        "unclejimmy/bricks?sort=name",
      ]) {
        await mount(
          page,
          path + "&returnTo=/admin&session=redacted&utm_source=x#private",
        );
        const button = page.getByRole("button", { name: "Share this view" });
        if (path.startsWith("cardattack/set")) {
          await page.getByLabel("Sort tracked sets").selectOption("year");
          await page.getByLabel("Sort tracked sets").selectOption("progress");
        }
        await button.press("Enter");
        await expect(button).toBeFocused();
        const url = new URL(
          (await page.locator("body").getAttribute("data-shared"))!,
        );
        expect(url.origin + url.pathname).toBe(
          "https://www.tullyelly.com/" + path.split("?")[0],
        );
        const replay = "http://directory.test" + url.pathname + url.search;
        expect(url.hash).toBe("");
        expect(Object.fromEntries(url.searchParams)).toEqual(
          Object.fromEntries(new URLSearchParams(path.split("?")[1])),
        );
        await mount(fresh, url.pathname.slice(1) + url.search);
        const controls = (p: Page) =>
          p
            .locator("main select, main input[type=search]")
            .evaluateAll((nodes) =>
              nodes.map((n) => (n as HTMLInputElement).value),
            );
        await expect.poll(() => controls(fresh)).toEqual(await controls(page));
        const results = (p: Page) =>
          p
            .locator("main a[href]")
            .evaluateAll((nodes) =>
              nodes.map((node) => (node as HTMLAnchorElement).pathname),
            );
        await expect.poll(() => results(fresh)).toEqual(await results(page));
        await expect(fresh.locator("main a[href]").first()).toBeAttached();
        await expect(
          fresh.getByRole("button", { name: "Clear filters" }),
        ).toBeVisible();
        await fresh.getByRole("button", { name: "Clear filters" }).click();
        await expect(fresh).not.toHaveURL(replay);
        await fresh.goBack();
        await expect(fresh).toHaveURL(replay);
        await fresh.goForward();
        await expect(fresh).not.toHaveURL(replay);
        await page.screenshot({
          path: info.outputPath(
            path.split("?")[0].replaceAll("/", "-") + "-" + width + ".png",
          ),
        });
      }
    } finally {
      await fresh.close();
    }
  });
}

for (const width of [320, 390, 1024, 1440]) {
  test.describe("Explore journey " + width, () => {
    const phone = width < 1024;
    test.use({ hasTouch: phone });
    test("from home through Giannis to teams and back to browsing", async ({
      page,
    }, info) => {
      await page.setViewportSize({ width, height: width === 1024 ? 640 : 844 });
      await page.addInitScript(() =>
        sessionStorage.setItem("explore-journey", "1"),
      );
      await mount(page);
      const toggle = page.getByTestId(
        phone ? "nav-mobile-trigger" : "nav-desktop-menu",
      );
      const panel = page.getByRole("dialog", { name: "Explore" });
      const activate = async (el: ReturnType<Page["locator"]>) => {
        if (phone) await el.tap();
        else {
          await el.focus();
          await page.keyboard.press("Enter");
        }
      };
      await activate(toggle);
      await expect(panel).toBeVisible();
      const count = await page.evaluate(() => history.length);
      await activate(panel.getByTestId("topic-cardattack"));
      await expect(panel.getByText("Players on the cards")).toBeVisible();
      expect(await page.evaluate(() => history.length)).toBe(count);
      await expect(panel.locator("[aria-current]")).toHaveCount(0);
      await activate(panel.getByRole("link", { name: "Homies", exact: true }));
      await expect(page).toHaveURL(/cardattack\/homies$/);
      const player = page
        .getByRole("link", { name: /^Giannis Antetokounmpo/ })
        .first();
      await activate(player);
      await expect(page.getByRole("heading", { level: 1 })).toContainText(
        "Giannis",
      );
      await activate(toggle);
      await expect(panel.getByText("Sports teams")).toBeVisible();
      await expect(panel.locator("[aria-current]")).toHaveCount(0);
      await page.mouse.move(0, 0);
      await page.screenshot({
        path: info.outputPath("explore-" + width + ".png"),
        animations: "disabled",
      });
      await activate(panel.getByRole("link", { name: "Clans", exact: true }));
      await expect(page).toHaveURL(/cardattack\/clans$/);
      await page.goBack();
      await expect(panel).toHaveCount(0);
      await activate(toggle);
      if (phone)
        await activate(panel.getByRole("button", { name: "All topics" }));
      await activate(panel.getByTestId("topic-theabbott"));
      await expect(panel.getByText("Music artists")).toBeVisible();
      if (phone)
        await activate(panel.getByRole("button", { name: "All topics" }));
      await activate(panel.getByTestId("topic-unclejimmy"));
      await expect(panel.getByText("Restaurant reviews")).toBeVisible();
      if (phone)
        await activate(panel.getByRole("button", { name: "All topics" }));
      await expect(
        panel.getByRole("link", { name: "Chronicle tags" }),
      ).toHaveAttribute("href", "/shaolin/tags");
      await page.keyboard.press("Control+k");
      await expect(page.getByPlaceholder(/find a page/i)).toBeFocused();
      await expect(panel).toHaveCount(0);
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await activate(toggle);
      await page.setViewportSize({ width: phone ? 1100 : 600, height: 360 });
      await expect(panel).toHaveCount(0);
      await expect(
        page.getByRole("link", { name: "Chronicles", exact: true }),
      ).toHaveAttribute("href", "/shaolin");
    });
  });
}

test("Explore journey preserves a filtered player visit through history", async ({
  page,
}) => {
  await page.addInitScript(() =>
    sessionStorage.setItem("explore-journey", "1"),
  );
  await mount(page, "cardattack/homies?q=greek&sort=name");
  const player = page
    .getByRole("link", { name: /^Giannis Antetokounmpo/ })
    .first();
  await player.focus();
  const y = (await player.boundingBox())!.y;
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Giannis",
  );
  await page.goBack();
  await expect(page.getByRole("searchbox")).toHaveValue("greek");
  await expect(player).toBeFocused();
  expect(Math.abs((await player.boundingBox())!.y - y)).toBeLessThanOrEqual(2);
  await page.goForward();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Giannis",
  );
  await page.getByTestId("nav-desktop-menu").click();
  await expect(page.getByTestId("topic-cardattack")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("Explore journey in short landscape with enlarged text", async ({
  page,
}) => {
  await page.setViewportSize({ width: 640, height: 320 });
  await mount(page, "navigation-fixture");
  await page.addStyleTag({ content: "html { font-size: 200% }" });
  await page.getByTestId("nav-mobile-trigger").click();
  await page.getByTestId("topic-unclejimmy").click();
  const panel = page.getByRole("dialog");
  const last = panel.getByRole("link").last();
  await last.scrollIntoViewIfNeeded();
  await expect(last).toBeInViewport();
  await expect(
    panel.getByRole("button", { name: "Close menu" }),
  ).toBeInViewport();
  await panel.getByRole("button", { name: "All topics" }).click();
  await expect(page.getByTestId("topic-unclejimmy")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("nav-mobile-trigger")).toBeFocused();
  await page.getByTestId("nav-mobile-search").click();
  await expect(page.getByPlaceholder(/find a page/i)).toBeFocused();
});
for (const width of [390, 1440]) {
  test.describe("Connected Chronicles " + width, () => {
    test.use({ hasTouch: width === 390, viewport: { width, height: 844 } });
    test("review surfaces and trade galleries", async ({ page }, info) => {
      await mount(page, "review/tag");
      await page.route(
        /(?:_next\/image|\/images\/optimus\/)/,
        async (route) => {
          const url = new URL(route.request().url());
          const src = url.searchParams.get("url") ?? url.pathname;
          if (
            !/^\/images\/optimus\/madvillainy\/859536\/859536-[01]\.webp$/.test(
              src,
            )
          )
            return route.abort();
          await new Promise((r) => setTimeout(r, 200));
          await route.fulfill({
            path: "public" + src,
            contentType: "image/webp",
          });
        },
      );
      const save = async (name: string) => {
        await expect(
          page.getByRole("table", { name: "Chronicles table" }),
        ).toHaveCount(1);
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBe(true);
        await page.screenshot({
          path: info.outputPath(name + "-" + width + ".png"),
          fullPage: true,
        });
      };
      await expect(
        page.getByRole("link", { name: "#giannis antetokounmpo" }),
      ).toBeVisible();
      await save("tag");
      const toggle = page
        .locator("button[aria-expanded]")
        .filter({ hasText: /^\+|Show fewer/ })
        .first();
      if (width === 390) await toggle.tap();
      else await toggle.press("Enter");
      await expect(toggle).toHaveAttribute("aria-expanded", "true");
      await toggle.press("Space");
      await expect(toggle).toBeFocused();
      for (const key of ["archive", "giannis", "bucks", "lulu", "artist"]) {
        await page.goto("http://directory.test/review/" + key);
        await save(key);
        if (key === "giannis" || key === "bucks") {
          await expect(
            page.getByText(
              key === "giannis" ? "Via #bucks-n-six" : "Via #freak",
            ),
          ).toBeVisible();
          await page.getByLabel("Chronicle connection").selectOption("direct");
          await page.reload();
          await expect(page.getByLabel("Chronicle connection")).toHaveValue(
            "direct",
          );
          await expect(
            page.getByRole("link", { name: "lost", exact: true }),
          ).toHaveCount(key === "bucks" ? 1 : 0);
          if (key === "bucks") {
            const lost = page.getByRole("link", { name: "lost", exact: true });
            await lost.press("Enter");
            await expect(page).toHaveURL(/shaolin\/lost$/);
            await page.goBack();
            await expect(lost).toBeFocused();
            await expect(page.getByLabel("Chronicle connection")).toHaveValue(
              "direct",
            );
            await page.goForward();
            await expect(page).toHaveURL(/shaolin\/lost$/);
          }
        }
      }
      await page.goto(
        "http://directory.test/cardattack/set-collector/2001-upper-deck",
      );
      await save("set");
      const jump = page.getByRole("link", { name: /madvillainy.*859536/ });
      await jump.press("Enter");
      await expect(page).toHaveURL(/madvillainy#release-section-2$/);
      await page.reload();
      await expect(page.locator("#release-section-2")).toBeInViewport();
      async function gallery() {
        await page.getByTestId("folder-carousel-thumbnail").press("Enter");
        const current = page
          .getByRole("dialog")
          .locator(".yarl__slide_current img")
          .first();
        for (const n of [0, 1]) {
          if (n)
            await page
              .getByRole("dialog")
              .getByRole("button", { name: "Next", exact: true })
              .press("Enter");
          await expect(current).toHaveAttribute(
            "alt",
            "Trade photo " + (n + 1),
          );
          await expect
            .poll(() =>
              current.evaluate((el) =>
                decodeURIComponent((el as HTMLImageElement).currentSrc),
              ),
            )
            .toContain("859536-" + n + ".webp");
          await expect
            .poll(() =>
              current.evaluate((el) => (el as HTMLImageElement).naturalWidth),
            )
            .toBeGreaterThan(0);
        }
        await page.keyboard.press("Escape");
      }
      await gallery();
      await page.getByRole("link", { name: "Trade timeline" }).press("Enter");
      await gallery();
      await page.goBack();
      await page.goBack();
      await expect(jump).toBeFocused();
      await page.keyboard.press("Tab");
      await expect(
        page
          .locator("#chronicles-madvillainy")
          .getByRole("link", { name: "#george" }),
      ).toBeFocused();
    });
  });
}

for (const width of [390, 1440]) {
  test.describe("dojo " + width, () => {
    test.use({ hasTouch: width < 600, viewport: { width, height: 884 } });
    test("header, direct matches, passages and Back", async ({
      page,
    }, info) => {
      test.setTimeout(70000);
      await mount(page, "search");
      const shot = async (name: string) => {
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBe(true);
        await page.screenshot({
          path: info.outputPath(name + "-" + width + ".png"),
        });
      };
      const trigger = page.getByTestId(
        width < 600 ? "nav-mobile-search" : "nav-desktop-search",
      );
      if (width < 600) await trigger.tap();
      else await trigger.click();
      const input = page.getByPlaceholder(/find a page/i);
      await expect(input).toBeFocused();
      await expect(page.getByRole("dialog")).toHaveCount(1);
      const requests: string[] = [];
      await page.route("**/api/search/suggestions", async (route) => {
        const q = route.request().postDataJSON();
        requests.push(q);
        if (q === "failure") return route.abort();
        if (q === "delayed")
          await new Promise((resolve) => setTimeout(resolve, 650));
        await route.fulfill({
          json: {
            items: [
              {
                href: "/cardattack/homies/freak",
                title: q === "delayed" ? "Stale" : "Giannis Antetokounmpo",
                detail: "CardAttack · Homie · Profile",
              },
            ],
          },
        });
      });
      await input.fill("delayed");
      await expect.poll(() => requests.length).toBe(1);
      await input.fill("Greek");
      await input.fill("Greek Freak");
      await expect(page.getByText("Giannis Antetokounmpo")).toBeVisible();
      await page.waitForTimeout(700);
      expect(requests).toEqual(["delayed", "Greek Freak"]);
      await expect(page.getByText("Stale")).toHaveCount(0);
      await shot("header");
      await input.press("ArrowDown");
      await expect(
        page.locator('[cmdk-item][aria-selected="true"]'),
      ).toContainText("Giannis");
      await input.press("Enter");
      await expect(page).toHaveURL(/homies\/freak$/);
      await page.goBack();
      await trigger.click();
      await input.press("Escape");
      await expect(trigger).toBeFocused();
      await trigger.click();
      await input.fill("failure");
      await expect.poll(() => requests.length).toBe(3);
      await input.fill("Giannis");
      await input.press("Enter");
      await expect(page).toHaveURL(/search\?q=Giannis$/);
      const profile = page.getByRole("link", {
        name: /Profile for Giannis Ant/,
      });
      await expect(profile).toBeVisible();
      await shot("giannis");
      await profile.press("Enter");
      await expect(page).toHaveURL(/homies\/freak$/);
      await page.goBack();
      await expect(profile).toBeFocused();
      await page.keyboard.press("Tab");
      await expect(
        page.getByRole("link", { name: /tagged Chronicles for Giannis Ant/ }),
      ).toBeFocused();
      await page
        .getByRole("main")
        .getByRole("link", { name: /^Chronicles/ })
        .click();
      await page.getByRole("link", { name: "Next" }).click();
      await expect(page).toHaveURL(/page=2/);
      await page.reload();
      await page.locator("[data-result-key]").first().waitFor();
      await shot("paging");
      for (const [term, name] of [
        ["random sock", "body"],
        ["880998", "trade"],
        ["zzzqxunfindable", "empty"],
      ]) {
        const box = page.getByRole("searchbox");
        await box.fill(term);
        await box.press("Enter");
        await page.waitForURL(
          (url) =>
            url.pathname === "/search" && url.searchParams.get("q") === term,
        );
        await page
          .getByRole("heading", { level: 1, name: "Search the dojo" })
          .waitFor();
        if (name === "empty")
          await expect(page.getByText(/No matches found/)).toBeVisible();
        else
          await expect(
            page.getByRole("link", { name: /Jump to section/ }).first(),
          ).toBeVisible();
        await shot(name);
        if (name === "trade") {
          const trade = page.getByRole("link", { name: "TCDb 880998" });
          await expect(trade).toBeVisible();
          await trade.press("Enter");
          await expect(page).toHaveURL(/tcdb-trades\/880998$/);
          await page.goBack();
          await expect(trade).toBeFocused();
          const jump = page.getByRole("link", {
            name: /Jump to section 4 of lost/,
          });
          await jump.press("Enter");
          await expect(page).toHaveURL(/lost#release-section-4$/);
          await page.goBack();
          await expect(jump).toBeFocused();
          await shot("back");
        }
      }
    });
  });
}

for (const width of [390, 1366])
  test.describe("Connected search " + width, () => {
    test.use({
      hasTouch: width === 390,
      viewport: { width, height: width === 390 ? 844 : 768 },
    });
    test("verified subjects, related stories and return", async ({
      page,
    }, info) => {
      test.setTimeout(100000);
      await page.addInitScript(() =>
        sessionStorage.setItem("connected-review", "1"),
      );
      await mount(page, "search");
      await page.route("**/api/search/suggestions", (route) =>
        route.fulfill({
          json: {
            items: [
              {
                title: "Giannis Antetokounmpo",
                detail: "CardAttack · Homie",
                href: "/cardattack/homies/freak",
              },
            ],
          },
        }),
      );
      const trigger = page.getByTestId(
        width === 390 ? "nav-mobile-search" : "nav-desktop-search",
      );
      if (width === 390) await trigger.tap();
      else await trigger.click();
      const input = page.getByPlaceholder(/find a page/i);
      await input.fill("Greek Freak");
      await expect(page.getByText("Giannis Antetokounmpo")).toBeVisible();
      await input.press("ArrowDown");
      await input.press("Enter");
      await expect(
        page.getByText("Via #bucks-n-six", { exact: true }),
      ).toBeVisible();
      const group = page.getByRole("link", {
        name: "Milwaukee Bucks",
        exact: true,
      });
      if (width === 390) await group.tap();
      else await group.press("Enter");
      await expect(
        page.getByText("Direct #bucks-n-six", { exact: true }),
      ).toBeVisible();
      const lost = page.getByRole("link", { name: "lost", exact: true });
      await lost.scrollIntoViewIfNeeded();
      const profileY = await page.evaluate(() => window.scrollY);
      await lost.press("Enter");
      await expect(page).toHaveURL(/shaolin\/lost$/);
      await page.goBack();
      await expect(lost).toBeFocused();
      await expect
        .poll(() =>
          page.evaluate((y) => Math.abs(window.scrollY - y), profileY),
        )
        .toBeLessThan(5);
      await page.goForward();
      await expect(page).toHaveURL(/shaolin\/lost$/);
      await page.goto("http://directory.test/search?q=Giannis&related=only");
      await expect(page.getByText(/Via Milwaukee Bucks/).first()).toBeVisible();
      await expect(
        page.locator('[data-result-key="/shaolin/lost"]'),
      ).toHaveCount(1);
      const search = page.getByRole("searchbox", { name: "Search tullyelly" });
      await search.fill("Giannis Bucks");
      await search.press("Enter");
      await expect(page.getByText("20 shared Chronicles")).toBeVisible();
      await page.getByText("Advanced filters", { exact: true }).click();
      await page.getByLabel("Chronicle alter ego").selectOption("cardattack");
      await page.getByLabel("From", { exact: true }).fill("2000-01-01");
      await page.getByRole("button", { name: "Apply filters" }).click();
      await expect(
        page.getByRole("link", { name: "Remove alter ego cardattack" }),
      ).toBeVisible();
      await page.reload();
      const jump = page.getByRole("link", { name: /Jump to section/ }).first();
      await expect(jump).toBeVisible();
      const href = await jump.getAttribute("href");
      expect(href).toMatch(/#release-section-\d+$/);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await page.screenshot({
        path: info.outputPath("filters-" + width + ".png"),
      });
      await jump.focus();
      await jump.scrollIntoViewIfNeeded();
      await page.screenshot({
        path: info.outputPath("joint-" + width + ".png"),
      });
      const resultsY = await page.evaluate(() => window.scrollY);
      await page.route("http://directory.test/search?**", async (route) => {
        await new Promise((resolve) => setTimeout(resolve, 250));
        await route.fallback();
      });
      await jump.press("Enter");
      await expect(page).toHaveURL("http://directory.test" + href);
      await expect(page.locator("#" + href!.split("#")[1])).toBeInViewport();
      await page.goBack();
      await expect(jump).toBeFocused();
      await expect
        .poll(() =>
          page.evaluate((y) => Math.abs(window.scrollY - y), resultsY),
        )
        .toBeLessThan(5);
      await page.getByRole("link", { name: "Reset filters" }).click();
      await expect(page).not.toHaveURL(/ego=/);
    });
  });

for (const phone of [true, false]) {
  test.describe("shortcuts " + (phone ? "phone" : "desktop"), () => {
    test.use({
      hasTouch: phone,
      viewport: { width: phone ? 390 : 1440, height: 900 },
    });
    test.beforeEach(async ({ page }) => {
      await page.addInitScript(() => {
        sessionStorage.setItem("explore-journey", "1");
        sessionStorage.setItem("shortcuts", "1");
        sessionStorage.setItem(
          "shortcut-admin",
          sessionStorage.getItem("shortcut-admin") ?? "1",
        );
      });
    });
    test("shared device, refresh, Search and removal", async ({
      page,
    }, info) => {
      const use = async (el: ReturnType<Page["locator"]>) => {
        if (phone) await el.tap();
        else await el.press("Enter");
      };
      const toggle = page.getByTestId(
        phone ? "nav-mobile-trigger" : "nav-desktop-menu",
      );
      const panel = page.getByRole("dialog", { name: "Explore" });
      const pins = panel.getByRole("region", { name: /Favorites/ });
      const recent = panel.getByRole("region", { name: /Recent/ });
      const back = async () => {
        if (phone) await use(panel.getByRole("button", { name: "All topics" }));
      };
      await mount(page);
      await use(toggle);
      await expect(panel.locator("[data-explore-topic]")).toHaveCount(5);
      await expect(panel.getByRole("region")).toHaveCount(0);
      await use(panel.getByTestId("topic-mark2"));
      await expect(panel.locator('a[href="/mark2/admin"]')).toBeVisible();
      await back();
      await use(panel.getByTestId("topic-cardattack"));
      await use(panel.getByRole("button", { name: /^Pin Set Collector/ }));
      await use(panel.getByRole("link", { name: "Clans", exact: true }));
      await expect(page).toHaveURL(/cardattack\/clans$/);
      await use(toggle);
      await back();
      await use(panel.getByTestId("topic-theabbott"));
      await use(
        panel.getByRole("button", { name: /^Pin Homies, Music artists/ }),
      );
      await use(panel.getByRole("link", { name: "The Crates", exact: true }));
      await expect(page).toHaveURL(/theabbott\/crates$/);
      await use(toggle);
      await back();
      await expect(recent.locator("a")).toHaveAttribute(
        "href",
        "/cardattack/clans",
      );
      await use(recent.locator("a"));
      await expect(page).toHaveURL(/cardattack\/clans$/);
      await page.goBack();
      await expect(page).toHaveURL(/theabbott\/crates$/);
      await page.evaluate(() => {
        sessionStorage.setItem("shortcut-admin", "0");
        localStorage.setItem(
          "te_cmdk_recent_v1",
          JSON.stringify([
            { href: "/mark2/admin", title: "Stale private title" },
            "//unsafe",
            "/cardattack/set-collector",
            "/cardattack/clans?x#y",
            "/cardattack/clans",
            "/unclejimmy/table-schema",
            "/mark2",
            "/cardattack",
          ]),
        );
      });
      await page.reload();
      await use(toggle);
      await back();
      await expect(pins.locator("a")).toHaveCount(2);
      await expect(recent.locator("a")).toHaveCount(3);
      expect(
        await recent
          .locator("a")
          .evaluateAll((links) => links.map((a) => a.getAttribute("href"))),
      ).toEqual(["/cardattack/clans", "/unclejimmy/table-schema", "/mark2"]);
      await expect(panel).not.toContainText("Stale private title");
      await expect(panel.locator('a[href="/mark2/admin"]')).toHaveCount(0);
      await page.mouse.move(0, 0);
      await page.screenshot({
        path: info.outputPath(phone ? "phone.png" : "desktop.png"),
        animations: "disabled",
      });
      await page.keyboard.press("Control+k");
      const input = page.getByPlaceholder(/find a page/i);
      await expect(input).toBeFocused();
      await expect(page.getByRole("dialog")).not.toContainText(
        "Stale private title",
      );
      await input.fill("admin");
      await expect(page.getByRole("option")).toHaveCount(1);
      await expect(page.getByRole("option")).toHaveText(/See all results/);
      await page.keyboard.press("Escape");
      await use(toggle);
      await back();
      await use(recent.getByRole("button", { name: /Clear/ }));
      await expect(recent).toHaveCount(0);
      await expect(pins.locator("a")).toHaveCount(2);
      await use(pins.getByRole("button").first());
      await expect(pins.getByRole("button")).toBeFocused();
      await use(pins.getByRole("button"));
      await expect(panel.getByTestId("topic-cardattack")).toBeFocused();
      await page.reload();
      await use(toggle);
      await back();
      await expect(panel.getByRole("region")).toHaveCount(0);
    });
    test("blocked storage leaves ordinary browsing available", async ({
      page,
    }) => {
      await page.addInitScript(() =>
        Object.defineProperty(window, "localStorage", {
          get() {
            throw new Error("blocked");
          },
        }),
      );
      await mount(page);
      await page
        .getByTestId(phone ? "nav-mobile-trigger" : "nav-desktop-menu")
        .click();
      const panel = page.getByRole("dialog", { name: "Explore" });
      await panel.getByTestId("topic-cardattack").click();
      await panel.getByRole("button", { name: /^Pin Set Collector/ }).click();
      await expect(panel.getByRole("status")).toContainText("Allow storage");
      await panel.getByRole("link", { name: "Set Collector" }).click();
      await expect(page).toHaveURL(/set-collector$/);
    });
  });
}
test("shortcuts sync between tabs", async ({ page, context }) => {
  const other = await context.newPage();
  for (const tab of [page, other]) {
    await tab.setViewportSize({ width: 1280, height: 800 });
    await mount(tab, "navigation-fixture");
    await tab.getByTestId("nav-desktop-menu").click();
  }
  await page.getByTestId("topic-cardattack").click();
  await page.getByRole("button", { name: /^Pin Set Collector/ }).click();
  const favorites = other.getByRole("region", { name: /Favorites/ });
  await expect(favorites).toContainText("Set Collector");
  await favorites.getByRole("button").click();
  await expect(page.getByRole("region", { name: /Favorites/ })).toHaveCount(0);
});

for (const phone of [true, false]) {
  test.describe("Discover more " + (phone ? "phone" : "desktop"), () => {
    test.use({
      hasTouch: phone,
      viewport: { width: phone ? 320 : 1440, height: phone ? 690 : 900 },
    });
    test("one published update, a sparse log and a profile suggestion", async ({
      page,
    }, info) => {
      await page.addInitScript(() => {
        sessionStorage.setItem("explore-journey", "1");
        sessionStorage.setItem("discovery", "1");
      });
      await mount(page);
      const activate = async (el: ReturnType<Page["locator"]>) => {
        if (phone) await el.tap();
        else await el.press("Enter");
      };
      const toggle = page.getByTestId(
        phone ? "nav-mobile-trigger" : "nav-desktop-menu",
      );
      const panel = page.getByRole("dialog", { name: "Explore" });
      const requests: string[] = [];
      page.on("request", (r) => requests.push(r.resourceType()));
      await activate(toggle);
      await activate(panel.getByTestId("topic-cardattack"));
      const log = panel.getByRole("link", { name: "Releases", exact: true });
      await expect(log).toHaveAccessibleDescription(/A day at the card shop/);
      await expect(panel.getByText("What’s new")).toBeVisible();
      await log.scrollIntoViewIfNeeded();
      expect(
        await panel.evaluate((el) => el.scrollWidth <= el.clientWidth),
      ).toBe(true);
      await page.screenshot({
        path: info.outputPath(
          phone ? "release-phone.png" : "release-desktop.png",
        ),
        animations: "disabled",
      });
      expect(requests).toEqual([]);
      await activate(log);
      await expect(page).toHaveURL(/cardattack\/releases$/);
      await expect(page.getByRole("heading", { level: 1 })).toContainText(
        "cardattack releases",
      );
      await page.goBack();
      await activate(toggle);
      await activate(panel.getByTestId("topic-mark2"));
      await expect(log).toHaveAttribute("href", "/mark2/releases");
      await expect(panel.getByText(/A day at the card shop/)).toHaveCount(0);
      await activate(panel.getByRole("link", { name: "Shaolin Scrolls" }));
      await expect(page).toHaveURL(/mark2\/shaolin-scrolls$/);
      await page.goto("http://directory.test/theabbott/homies/doom");
      await activate(toggle);
      const crates = panel.getByRole("link", {
        name: "The Crates",
        exact: true,
      });
      await expect(crates).toHaveAccessibleDescription(
        /Discover artists by album/,
      );
      await expect(panel.locator('a[href="/theabbott/crates"]')).toHaveCount(1);
      await page.screenshot({
        path: info.outputPath(
          phone ? "artist-phone.png" : "artist-desktop.png",
        ),
        animations: "disabled",
      });
      await activate(crates);
      await expect(page).toHaveURL(/theabbott\/crates$/);
      await expect(page.getByRole("heading", { level: 1 })).toContainText(
        "The Crates",
      );
      await page.goBack();
      await page.evaluate(() =>
        localStorage.setItem("te_explore_pins_v1", '["/theabbott/crates"]'),
      );
      await page.reload();
      await activate(toggle);
      await expect(panel.getByText(/Discover artists by album/)).toHaveCount(0);
      await page.keyboard.press("Control+k");
      await expect(page.getByPlaceholder(/find a page/i)).toBeFocused();
      await expect(panel).toHaveCount(0);
    });
  });
}

for (const width of [390, 1366])
  test("Writing names and Back " + width, async ({ page }, info) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 768 });
    await mount(page, "review/giannis?names=1");
    await page
      .locator("summary")
      .filter({ hasText: "Names I’ve used" })
      .press("Enter");
    await page
      .getByRole("button", { name: "our boi", exact: true })
      .press("Enter");
    await expect(
      page.getByText("1 matching Chronicle", { exact: true }),
    ).toBeVisible();
    await page
      .getByRole("button", { name: /Clear name/ })
      .scrollIntoViewIfNeeded();
    await page.screenshot({ path: info.outputPath("name-" + width + ".png") });
    await page.getByRole("button", { name: /Clear name/ }).click();
    await page.goBack();
    await expect(
      page.getByRole("button", { name: /Clear name/ }),
    ).toBeVisible();
    await page.goto("http://directory.test/review/bucks");
    await page
      .locator("summary")
      .filter({ hasText: "Names I’ve used" })
      .press("Enter");
    await page.locator("details button").first().press("Enter");
    await expect(
      page.getByRole("button", { name: /Clear name/ }),
    ).toBeVisible();
  });

for (const width of [390, 1366])
  test(
    "Directory review with navigation " + width,
    async ({ page, browser }, info) => {
      const viewport = { width, height: width === 390 ? 844 : 768 };
      await page.setViewportSize(viewport);
      const setup = () => {
        sessionStorage.setItem("directory-review", "1");
        Object.defineProperty(navigator, "share", {
          value: async ({ url }: ShareData) => {
            document.body.dataset.shared = url;
          },
        });
      };
      await page.addInitScript(setup);
      await mount(page, "cardattack/lcs?page=2");
      for (const route of [
        "cardattack/lcs",
        "cardattack/usps",
        "unclejimmy/bricks",
        "cardattack/set-collector",
      ]) {
        await page.goto("http://directory.test/" + route);
        await expect(page.locator("main h1")).toHaveCount(1);
        await expect(page.locator("[data-overview-details]")).toBeVisible();
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBe(true);
        await page.screenshot({
          animations: "disabled",
          path: info.outputPath(route.split("/")[1] + "-" + width + ".png"),
        });
        if (route.endsWith("lcs") || route.endsWith("usps")) {
          const row = page.locator("main tbody tr:visible").first();
          if (width === 1366) {
            const box = await row.boundingBox();
            expect(box).not.toBeNull();
            expect(box!.y + box!.height).toBeLessThanOrEqual(768);
          }
          await page
            .getByRole("button", { name: /Expand/ })
            .first()
            .press("Enter");
          await expect(page.getByRole("dialog")).toBeVisible();
          await page.keyboard.press("Escape");
          await expect(page).not.toHaveURL(/state=/);
          await page.locator("[data-overview-details] button").press("Enter");
          await expect(page).toHaveURL(/state=WI/);
          await page.reload();
          await expect(
            page
              .getByLabel(/by state/i)
              .filter({ visible: true })
              .first(),
          ).toBeVisible();
          await page.getByRole("button", { name: "Clear filters" }).click();
          await expect(page).not.toHaveURL(/state=/);
        }
      }
      await page
        .getByRole("button", { name: "View all matching sets" })
        .press("Enter");
      await page
        .getByLabel("Filter tracked sets by category")
        .selectOption("basketball");
      await page.getByRole("button", { name: "Next page" }).click();
      await expect(page).toHaveURL(/page=2/);
      await page
        .getByRole("button", { name: "Share this view" })
        .press("Enter");
      const shared = new URL(
        (await page.locator("body").getAttribute("data-shared"))!,
      );
      expect(shared.origin).toBe("https://www.tullyelly.com");
      expect(shared.searchParams.get("missing")).toBe("1");
      const fresh = await browser.newPage({ viewport });
      try {
        await fresh.addInitScript(setup);
        await mount(fresh, shared.pathname.slice(1) + shared.search);
        const results = (p: Page) =>
          p.locator('main a[href*="/cardattack/set-collector/"]:visible');
        await expect
          .poll(() => results(fresh).allTextContents())
          .toEqual(await results(page).allTextContents());
        const first = results(fresh).first();
        await first.press("Enter");
        await expect(
          fresh.getByRole("link", { name: /Back to Set Collector/ }),
        ).toBeVisible();
        await fresh.goBack();
        await expect(first).toBeFocused();
        await fresh.getByRole("button", { name: "Clear filters" }).click();
        await fresh.goBack();
        await expect(fresh).toHaveURL(
          "http://directory.test" + shared.pathname + shared.search,
        );
        await expect(page).toHaveURL(/page=2/);
      } finally {
        await fresh.close();
      }
    },
  );

for (const width of [390, 320, 1440]) {
  test.describe("Search polish " + width, () => {
    const phone = width < 600;
    test.use({
      hasTouch: phone,
      viewport: { width, height: 844 },
    });
    test("giannis, destination focus and independent scrolling", async ({
      page,
    }, info) => {
      test.setTimeout(70000);
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.addInitScript(() =>
        sessionStorage.setItem("search-polish", "1"),
      );
      await mount(page, "search");
      const shot = async (name: string) => {
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBe(true);
        await page.screenshot({
          path: info.outputPath(name + "-" + width + ".png"),
          animations: "disabled",
        });
      };
      const trigger = page.getByTestId(
        phone ? "nav-mobile-search" : "nav-desktop-search",
      );
      if (phone) await trigger.tap();
      else await trigger.click();
      const input = page.getByRole("combobox", { name: "Search tullyelly" });
      await expect(input).toBeFocused();
      await input.fill("giannis");
      const dialog = page.getByRole("dialog");
      const player = dialog.getByRole("option", {
        name: /Giannis Antetokounmpo.*Profile/,
      });
      const archive = dialog.getByRole("option", {
        name: /Tagged stories for Giannis Ant/,
      });
      const footer = dialog.getByRole("option", { name: /See all results/ });
      await expect(player).toBeVisible();
      await expect(
        dialog.getByRole("option", { name: /Giannis Lovefest.*Profile/ }),
      ).toBeVisible();
      await expect(
        dialog.getByRole("option", { name: /Tagged stories for/ }),
      ).toHaveCount(2);
      await expect(input).toHaveCSS("outline-style", "none");
      await expect(dialog.locator("[data-search-field]")).toHaveCSS(
        "outline-width",
        "2px",
      );
      await expect(footer).toHaveAttribute("aria-selected", "true");
      await shot("quick");
      await player.hover();
      await expect(footer).toHaveAttribute("aria-selected", "true");
      await input.press("ArrowDown");
      await expect(player).toHaveAttribute("aria-selected", "true");
      await input.press("ArrowDown");
      await expect(archive).toHaveAttribute("aria-selected", "true");
      await expect(input).toHaveAttribute(
        "aria-activedescendant",
        (await archive.getAttribute("id"))!,
      );
      await shot("choice");
      await page.setViewportSize({ width, height: 408 });
      const list = dialog.locator("[data-suggestion-scroll]");
      const top = await input.boundingBox();
      const bottom = await footer.boundingBox();
      await input.press("End");
      const last = list.getByRole("option").last();
      await expect(last).toHaveAttribute("aria-selected", "true");
      await expect
        .poll(async () =>
          last.evaluate(
            (e) =>
              e.getBoundingClientRect().bottom <=
              e.closest("[data-suggestion-scroll]")!.getBoundingClientRect()
                .bottom +
                1,
          ),
        )
        .toBe(true);
      expect(await input.boundingBox()).toEqual(top);
      expect(await footer.boundingBox()).toEqual(bottom);
      await expect(footer).toBeInViewport({ ratio: 1 });
      await shot("last");
      await page.setViewportSize({ width, height: 844 });
      await input.fill("x".repeat(120));
      const clear = dialog.getByRole("button", { name: "Clear search" });
      if (phone) await clear.tap();
      else {
        await input.press("Tab");
        await expect(clear).toBeFocused();
        await clear.press("Enter");
      }
      await expect(input).toHaveValue("");
      await expect(input).toBeFocused();
      await page.emulateMedia({ forcedColors: "active" });
      await expect(dialog.locator("[data-search-field]")).toHaveCSS(
        "outline-style",
        "solid",
      );
      await page.emulateMedia({ forcedColors: "none" });
      for (const [query, href] of [
        ["30732", "/unclejimmy/bricks/30732"],
        ["880998", "/cardattack/tcdb-trades/880998"],
        ["v2.7.10", "/mark2/shaolin-scrolls/135"],
        ["random sock", "/shaolin/vomitspit"],
        ["Giannnis", "/cardattack/homies/freak"],
        ["giannis", "/cardattack/homies/freak"],
      ]) {
        await input.fill(query);
        await expect(list.getByRole("option").first()).toHaveAttribute(
          "data-value",
          href,
        );
      }
      await input.press("Enter");
      await expect(page).toHaveURL(/search\?q=giannis$/);
      const filters = page.getByText("Advanced filters", { exact: true });
      await expect(filters).toBeVisible();
      await shot("results");
      const tagged = page.getByRole("link", {
        name: /tagged Chronicles for Giannis Ant/,
      });
      await tagged.press("Enter");
      await expect(page).toHaveURL(/shaolin\/tags\/freak$/);
      await page.goBack();
      await expect(tagged).toBeFocused();
      await page.keyboard.press("Tab");
      await expect(
        page.getByRole("link", { name: /Profile for Giannis Lovefest/ }),
      ).toBeFocused();
      await filters.click();
      await page.getByLabel("From", { exact: true }).fill("2000-01-01");
      await page.getByRole("button", { name: "Apply filters" }).click();
      await expect(
        page.getByRole("link", { name: /Remove start date/ }),
      ).toBeVisible();
      await shot("active");
      const box = page.getByRole("searchbox");
      await page
        .getByRole("search")
        .getByRole("button", { name: "Clear search" })
        .click();
      await expect(box).toBeFocused();
      await expect(box).toHaveValue("");
      await trigger.click();
      await input.fill("giannis");
      await expect(archive).toBeVisible();
      if (phone) await archive.tap();
      else await archive.click();
      await expect(page).toHaveURL(/shaolin\/tags\/freak$/);
    });
  });
}

test("Search polish keeps an intentional choice when delayed suggestions reorder or displace it", async ({
  page,
}) => {
  await mount(page, "search");
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/search/suggestions", async (route) => {
    await gate;
    const count = route.request().postDataJSON() === "homies" ? 1 : 6;
    await route.fulfill({
      json: {
        items: Array.from({ length: count }, (_, i) => ({
          href: "/shaolin/" + i,
          title: "Story " + i,
          priority: 155,
          group: "Chronicles",
        })),
      },
    });
  });
  await page.keyboard.press("Control+k");
  const input = page.getByRole("combobox", { name: "Search tullyelly" });
  const selected = page.getByRole("option", { selected: true });
  await input.fill("homies");
  await input.press("ArrowDown");
  await expect(selected).toHaveAttribute("data-value", /\/homies$/);
  const href = await selected.getAttribute("data-value");
  release();
  await expect(page.getByText("Story 0")).toBeVisible();
  await expect(selected).toHaveAttribute("data-value", href!);
  await input.fill("homie");
  await input.press("ArrowDown");
  await expect(selected).toHaveAttribute("data-value", /\/homies$/);
  await expect(page.getByText("Story 5")).toBeVisible();
  await expect(selected).toHaveText(/See all results/);
  await expect(input).toHaveAttribute(
    "aria-activedescendant",
    (await selected.getAttribute("id"))!,
  );
  await input.press("Enter");
  await expect(page).toHaveURL(/search\?q=homie$/);
});

for (const width of [320, 390, 1440]) {
  test.describe("Tag overflow " + width, () => {
    test.use({
      hasTouch: width < 768,
      viewport: { width, height: 900 },
    });
    test("flows both ways and respects reduced motion", async ({
      page,
    }, info) => {
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await page.addInitScript(() =>
        sessionStorage.setItem("connected-review", "1"),
      );
      await mount(page, "shaolin/tags/freak");
      const toggle = page
        .getByRole("button", { name: /Show (\d+ more|fewer) tags/ })
        .first();
      const pills = toggle.locator("..");
      const url = page.url();
      await toggle.scrollIntoViewIfNeeded();
      const count = Number((await toggle.innerText()).slice(1));
      const before = await pills.locator(":scope > a").allTextContents();
      expect(before).toHaveLength(3);
      const capture = async (name: string) => {
        await page.screenshot({
          path: info.outputPath(width + "-" + name + ".png"),
        });
      };
      await capture("before");
      for (const direction of ["expand", "collapse"]) {
        if (width < 768) await toggle.tap();
        else await toggle.press(direction === "expand" ? "Enter" : "Space");
        await expect(toggle).toBeFocused();
        expect(
          await toggle.evaluate((button) => {
            const animations = button.getAnimations({ subtree: true });
            for (const animation of animations) {
              animation.pause();
              animation.currentTime = 220;
            }
            return animations.length;
          }),
        ).toBeGreaterThan(0);
        await capture(direction);
        await toggle.evaluate((button) =>
          button.getAnimations({ subtree: true }).forEach((a) => a.finish()),
        );
        const expanded = direction === "expand";
        await expect(toggle).toHaveAttribute("aria-expanded", String(expanded));
        expect(
          await toggle.evaluate(
            (el) => el.parentElement?.lastElementChild === el,
          ),
        ).toBe(true);
        const labels = await pills.locator(":scope > a").allTextContents();
        expect(labels.slice(0, 3)).toEqual(before);
        expect(labels).toHaveLength(expanded ? 3 + count : 3);
        await capture(direction + "-end");
      }
      for (const key of ["Enter", "Space", "Enter"]) await toggle.press(key);
      await expect(toggle).toHaveText("Show fewer");
      await page.setViewportSize({ width: width + 1, height: 900 });
      await expect
        .poll(() =>
          toggle.evaluate((el) => el.getAnimations({ subtree: true }).length),
        )
        .toBe(0);
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.addStyleTag({ content: "html {font-size:125%}" });
      await toggle.press("Space");
      await toggle.press("Enter");
      expect(
        await toggle.evaluate(
          (el) => el.getAnimations({ subtree: true }).length,
        ),
      ).toBe(0);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await expect(page).toHaveURL(url);
      for (const route of [
        "/shaolin",
        "/cardattack/homies/freak",
        "/cardattack/clans/bucks-n-six",
      ]) {
        const destination = "http://directory.test" + route;
        await page.goto(destination);
        await toggle.press("Enter");
        await expect(toggle).toHaveText("Show fewer");
        await expect(toggle).toBeFocused();
        await toggle.press("Space");
        await expect(toggle).toHaveAttribute("aria-expanded", "false");
        await expect(page).toHaveURL(destination);
      }
    });
  });
}

for (const origin of [
  "http://localhost:3000",
  "https://fixture.vercel.app",
  "https://www.tullyelly.com",
]) {
  for (const native of [true, false]) {
    test(`clean trade share from ${origin} native=${native}`, async ({
      page,
      browser,
    }) => {
      await page.setViewportSize({ width: native ? 390 : 1440, height: 650 });
      await page.addInitScript((useNative) => {
        const capture = async (url: string) => {
          document.body.dataset.shared = url;
        };
        Object.defineProperty(navigator, "share", {
          value: useNative
            ? ({ url }: { url: string }) => capture(url)
            : undefined,
        });
        Object.defineProperty(navigator, "clipboard", {
          value: { writeText: capture },
        });
      }, native);
      const ledger =
        "cardattack/tcdb-trades?q=Partner&status=Completed&sort=oldest&page=2";
      await mount(page, ledger, origin);
      const trade = page
        .getByRole("link", { name: "880998", exact: true })
        .filter({ visible: true });
      await trade.focus();
      const position = await page.evaluate(() => scrollY);
      await trade.press("Enter");
      await expect(page).toHaveURL(/880998\?returnTo=/);
      const sender = page.url();
      const button = page.getByRole("button", { name: "Share this page" });
      await button.press("Enter");
      const expected =
        "https://www.tullyelly.com/cardattack/tcdb-trades/880998";
      await expect(page.locator("body")).toHaveAttribute(
        "data-shared",
        expected,
      );
      await expect(page).toHaveURL(sender);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      const fresh = await browser.newPage();
      try {
        await mount(fresh, new URL(expected).pathname.slice(1));
        await expect(
          fresh.getByRole("heading", { name: "TCDb Trade 880998" }),
        ).toBeVisible();
      } finally {
        await fresh.close();
      }
      await page.goBack();
      await expect(page).toHaveURL(origin + "/" + ledger);
      await expect(page.getByRole("searchbox")).toHaveValue("Partner");
      await expect(page.getByLabel("Filter TCDb trades by status")).toHaveValue(
        "Completed",
      );
      await expect(trade).toBeFocused();
      // ReadingReturn leaves native restoration within two pixels alone.
      await expect
        .poll(async () =>
          Math.abs((await page.evaluate(() => scrollY)) - position),
        )
        .toBeLessThanOrEqual(2);
    });
  }
}

for (const origin of [
  "http://localhost:3000",
  "https://fixture.vercel.app",
  "https://www.tullyelly.com",
]) {
  test(`copy exact Chronicle passages from ${origin}`, async ({ browser }) => {
    const sender = await browser.newPage({
      viewport: { width: 390, height: 760 },
      hasTouch: true,
    });
    const reader = await browser.newPage();
    try {
      await sender.addInitScript(() => {
        Object.defineProperty(navigator, "share", {
          value: () => {
            document.body.dataset.native = "unexpected";
          },
        });
        Object.defineProperty(navigator, "clipboard", {
          value: {
            writeText: async (url: string) => {
              document.body.dataset.link = url;
              document.body.dataset.copies = String(
                Number(document.body.dataset.copies ?? 0) + 1,
              );
            },
          },
        });
      });
      for (const [slug, ordinal, trade] of [
        ["lost", 4, "880998"],
        ["madvillainy", 2, "859536"],
      ] as const) {
        const path = "shaolin/" + slug;
        const id = "#release-section-" + ordinal;
        await mount(
          sender,
          path + "?returnTo=/private#release-section-1",
          origin,
        );
        const section = sender.locator(id);
        const button = section.getByRole("button", {
          name: "Copy section link",
        });
        await button.focus();
        await expect(button).toBeFocused();
        const before = await sender.evaluate(() => [location.href, scrollY]);
        await button.press("Enter");
        const expected = "https://www.tullyelly.com/" + path + id;
        await expect(sender.locator("body")).toHaveAttribute(
          "data-link",
          expected,
        );
        await section.getByRole("button", { name: "Link copied" }).tap();
        await expect(sender.locator("body")).toHaveAttribute(
          "data-copies",
          "2",
        );
        await expect(sender.locator("body")).not.toHaveAttribute(
          "data-native",
          "unexpected",
        );
        expect(await sender.evaluate(() => [location.href, scrollY])).toEqual(
          before,
        );
        const url = new URL(expected);
        await mount(reader, url.pathname.slice(1) + url.hash);
        await expect(reader.locator(id + " h2")).toContainText(trade);
        await expect(reader.locator(id + " h2")).toBeInViewport();
      }
    } finally {
      await reader.close();
      await sender.close();
    }
  });
}
