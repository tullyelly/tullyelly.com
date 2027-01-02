import { readFileSync } from "node:fs";
import type { Post } from "contentlayer/generated";
import type { Passages } from "@/lib/chronicle-passages";
import { indexSetChronicles } from "@/lib/set-chronicles";
import { getBricksSections } from "@/lib/bricks-content";
import { getLcsSections } from "@/lib/lcs-content";
import { getReviewSections } from "@/lib/review-content";
import { getTcdbTradeNarrativeDays } from "@/lib/tcdb-trades";
jest.mock("server-only", () => ({}));
jest.mock("contentlayer/generated", () => ({ allPosts: [] }));
jest.mock("@/lib/tcdb-trade-db", () => ({
  listTcdbTradeDaysFromDb: async () => [
    { tradeDate: "2026-12-25", side: "sent" },
  ],
}));

function fixture(slug: string): Post {
  return JSON.parse(
    readFileSync(
      ".contentlayer/generated/Post/chronicles__" + slug + ".mdx.json",
      "utf8",
    ),
  );
}

test("published mixed Chronicle routes use the generated source positions", async () => {
  const lost = fixture("lost");
  const sections = (post: Post) => (post.passages as Passages).sections;
  expect(sections(lost).find((s) => s.persona === "cardattack")?.ordinal).toBe(
    3,
  );
  expect(
    sections(fixture("bonnie")).find((s) => s.persona === "tullyelly")?.ordinal,
  ).toBe(2);
  expect(indexSetChronicles([lost])("2001-upper-deck")[0]).toMatchObject({
    url: "/shaolin/lost#release-section-4",
    trade: "880998",
  });
  for (const [trade, n] of [
    ["880998", 4],
    ["910272", 5],
  ] as const) {
    const days = await getTcdbTradeNarrativeDays(trade, [lost]);
    expect(days[0].sourcePosts[0].url).toBe(
      "/shaolin/lost#release-section-" + n,
    );
  }
  expect(
    getBricksSections("lego", "30732", [fixture("brickhead")])[0].postUrl,
  ).toBe("/shaolin/brickhead#release-section-2");
  expect(
    getLcsSections("cardboard-legacy", [fixture("kohler")])[0].postUrl,
  ).toBe("/shaolin/kohler#release-section-4");
  expect(
    getReviewSections("save-point", "gta-vi", [fixture("interviews")])[0],
  ).toMatchObject({ sectionOrdinal: 1, sourceOrdinal: 4 });
});

test("generated positions address actual JSX even after frontmatter and Unicode", () => {
  for (const slug of [
    "lost",
    "bonnie",
    "kohler",
    "interviews",
    "brickhead",
    "wildfires",
  ]) {
    const post = fixture(slug);
    const { sections, mentions } = post.passages as Passages;
    expect(sections.length).toBeGreaterThan(0);
    sections.forEach(({ ordinal, offset }, i) => {
      expect(ordinal).toBe(i + 1);
      expect(offset).toBeDefined();
      expect(post.body.raw.slice(offset)).toMatch(/^<ReleaseSection\b/);
    });
    for (const { ordinal } of mentions)
      if (ordinal) expect(sections[ordinal - 1].ordinal).toBe(ordinal);
  }
  expect((fixture("wildfires").passages as Passages).sections).toHaveLength(1);
});

test("set titles stay whole and both Upper Deck trades keep their own passages", async () => {
  const { setStoryRows } = await import("@/lib/set-chronicles");
  const rows = setStoryRows(
    [fixture("lost"), fixture("madvillainy")],
    "2001-upper-deck",
    "2001 Upper Deck",
  );
  expect(rows).toHaveLength(2);
  for (const [slug, n, trade] of [
    ["lost", 4, "880998"],
    ["madvillainy", 2, "859536"],
  ] as const) {
    const row = rows.find((r) => r.slug === slug);
    expect(row?.url).toBe("/shaolin/" + slug);
    expect(row?.jumps).toContainEqual({
      href: row?.url + "#release-section-" + n,
      label: expect.stringContaining(trade),
    });
  }
});

test("blank canvas has one direct row with Milwaukee as additional evidence", async () => {
  const { identityEvidence } = await import("@/lib/identity-evidence");
  const { chronicleRow } = await import("@/lib/chronicle-row");
  const post = fixture("blank-canvas");
  const row = identityEvidence(
    chronicleRow(post, new Map()),
    ["freak", "bucks-n-six"],
    new Map(),
  );
  expect(row.reasons).toEqual(["Direct #freak", "Via #bucks-n-six"]);
});

test("the Colossal Cafe alias and canonical ID share the second full-post passage", () => {
  const post = fixture("usa-usa-usa");
  for (const id of ["1", "colossal-cafe"]) {
    const sections = getReviewSections("table-schema", id, [post]);
    expect(sections).toHaveLength(1);
    expect(sections[0]).toMatchObject({
      postUrl: "/shaolin/usa-usa-usa",
      sourceOrdinal: 2,
    });
  }
  expect(getReviewSections("table-schema", "4", [post])).toEqual([]);
});

test("ORIGINALS keeps the historical rating and its own self-care passage", () => {
  const sections = getReviewSections("golden-age", "originals", [
    fixture("self-care"),
  ]);
  expect(sections[0]).toMatchObject({
    name: "ORIGINALS Mall of Antiques",
    ratingRaw: "7.2",
    postUrl: "/shaolin/self-care",
    sourceOrdinal: 2,
  });
});

test("Save Point mentions stay unrated and the guest section retains its credit", () => {
  const posts = [
    "skyfall",
    "interviews",
    "gta-vi-released",
    "desolation-of-smaug",
    "day-two",
    "agents",
    "dr-no",
    "trouble-mountain",
  ].map(fixture);
  const gta = getReviewSections("save-point", "gta-vi", posts);
  const minecraft = getReviewSections("save-point", "minecraft", posts);
  expect(gta).toHaveLength(8);
  expect(new Set(gta.map((s) => s.postSlug)).size).toBe(7);
  expect(gta.filter((s) => s.postSlug === "skyfall")).toHaveLength(2);
  expect(minecraft).toHaveLength(1);
  expect([...gta, ...minecraft].every((s) => !s.ratingRaw)).toBe(true);
  const guest = fixture("call-a-save-point");
  expect(getReviewSections("save-point", "mewgenics", [guest])).toHaveLength(1);
  expect(guest.body.raw).toMatch(
    /guestMage="bonnibel"\s+review=\{\{ type: "save-point", id: "mewgenics"/,
  );
});
