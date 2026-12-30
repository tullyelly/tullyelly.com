import { publicRecords } from "@/lib/search/records";
const mockSets = jest.fn();
jest.mock("@/lib/set-collector-content", () => ({
  listSetCollectorSummaryRows: () => mockSets(),
  getSetCollectorDetailHref: (s: string) => "/cardattack/set-collector/" + s,
}));
test("scope, unknown progress, zero and partial results", async () => {
  const failed = jest.fn();
  await publicRecords(new Set(), failed);
  expect(mockSets).not.toHaveBeenCalled();
  const visible = new Set(["/cardattack/set-collector"]);
  mockSets.mockResolvedValueOnce(
    [undefined, 0].map((cardsOwned, i) => ({
      cardsOwned,
      totalCards: 10,
      setName: "Upper Deck",
      releaseYear: 2001,
      setSlug: String(i),
    })),
  );
  expect(
    (await publicRecords(visible, failed)).map((r) => [r.title, r.description]),
  ).toEqual([
    ["2001 Upper Deck", "Progress unknown"],
    ["2001 Upper Deck", "0 of 10 cards"],
  ]);
  mockSets.mockRejectedValueOnce(new Error());
  expect(await publicRecords(visible, failed)).toEqual([]);
  expect(failed).toHaveBeenCalledTimes(1);
});
jest.mock("@/lib/tcdb-trade-db", () => ({
  listTcdbTradesFromDb: async () =>
    ["880998", "910272", "abc-3"].map((tradeId) => ({
      tradeId,
      partner: "Mike",
      status: "Completed",
      cityState: "secret",
    })),
}));
jest.mock("@/lib/tcdb-trade-partners-db", () => ({
  listTcdbTradePartnersFromDb: async () => [
    { id: 3, tcdbUsername: "Mike", tradeCount: 3 },
  ],
}));
test("public trade references and partner remain distinct", async () => {
  const rows = await publicRecords(
    new Set(["/cardattack/tcdb-trades", "/cardattack/tcdb-trade-partners"]),
    jest.fn(),
  );
  expect(rows.map((r) => r.href.split("/").pop())).toEqual([
    "880998",
    "910272",
    "abc-3",
    "3",
  ]);
  expect(JSON.stringify(rows)).not.toContain("secret");
});
jest.mock("@/lib/bricks-content", () => ({
  listBricksSummaries: async () => [
    { publicId: "30732", setName: "Alex’s Campfire Conflict" },
  ],
}));
jest.mock("@/lib/lcs-content", () => ({
  listLcsSummaries: async () => [{ slug: "legacy", name: "Cardboard Legacy" }],
}));
jest.mock("@/lib/usps-content", () => ({
  listUspsSummaries: async () =>
    ["WI", "IL"].map((state) => ({
      cityName: "Union",
      citySlug: "union-" + state,
      state,
    })),
}));
test("LEGO, shop and same-name offices use separate directory links", async () => {
  const rows = await publicRecords(
    new Set(["/unclejimmy/bricks", "/cardattack/lcs", "/cardattack/usps"]),
    jest.fn(),
  );
  expect(rows.map((r) => r.href.split("/").pop())).toEqual([
    "30732",
    "legacy",
    "union-WI",
    "union-IL",
  ]);
});
import { musicRecords } from "@/lib/search/records";
import type { Post } from "contentlayer/generated";
test("Crates retains published sources and omits provider URLs", () => {
  const rows = musicRecords(
    ["a", "b", "draft"].map((url) => ({
      url,
      draft: url === "draft",
      resolvedAlterEgo: "theabbott",
      musicUsages: [
        {
          type: "video",
          song: "Vomitspit",
          artistTag: "doom",
          album: "mm..food",
          url: "tracking",
        },
        { type: "playlist" },
      ],
    })) as unknown as Post[],
    new Map([["doom", { displayName: "MF DOOM" }]]),
  );
  expect(rows.map((r) => r.href)).toEqual(["a", "a", "b", "b"]);
  expect(rows[0].description).toContain("MF DOOM");
  expect(rows[1].title).toBe("Music appearance");
  expect(JSON.stringify(rows)).not.toContain("tracking");
});
jest.mock("@/lib/blog", () => ({ getPublishedPosts: () => [] }));
jest.mock("@/lib/review-content", () => ({
  listReviewSummariesFromContent: () => [
    { externalId: "34", name: "GTA VI", visitCount: 2 },
  ],
}));
jest.mock("@/lib/volleyball-tournament-db", () => ({
  getVolleyballTournamentListSummaries: async () => [
    { tournamentId: "22", tournamentName: "Open", roster: "hidden" },
  ],
}));
test("reviews and events have directory targets without invented sections", async () => {
  const rows = await publicRecords(
    new Set(["/unclejimmy/squad/volleyball", "/unclejimmy/call-a-save-point"]),
    jest.fn(),
  );
  expect(rows.map((r) => r.href)).toEqual([
    "/unclejimmy/squad/volleyball/22",
    "/unclejimmy/call-a-save-point/34",
  ]);
  expect(JSON.stringify(rows)).not.toContain("hidden");
});
jest.mock("@/lib/scrolls", () => ({
  getScrolls: async () => [
    { id: "51", name: "First", semver: "v1.2.3", release_date: "2026-01-01" },
    { id: "52" },
  ],
}));
test("only dated release summaries with version aliases", async () => {
  const rows = await publicRecords(
    new Set(["/mark2/shaolin-scrolls"]),
    jest.fn(),
  );
  expect(rows).toHaveLength(1);
  expect(rows[0].keywords).toContain("1.2.3");
});
test("one capped read marks overflow and preserves independent matches", async () => {
  mockSets.mockReset().mockResolvedValue(
    Array.from({ length: 2001 }, (_, i) => ({
      setName: "Deck",
      releaseYear: 2001,
      setSlug: String(i),
    })),
  );
  const failed = jest.fn();
  const rows = await publicRecords(
    new Set(["/cardattack/set-collector", "/cardattack/tcdb-trades"]),
    failed,
  );
  expect(rows).toHaveLength(2003);
  expect(mockSets).toHaveBeenCalledTimes(1);
  expect(failed).toHaveBeenCalledTimes(1);
});
