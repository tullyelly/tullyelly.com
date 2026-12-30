import { collectCrateAppearances } from "@/lib/music/crates";

describe("The Crates aggregation", () => {
  test("includes theabbott usages while preserving unclassified artists", () => {
    const posts = [
      {
        title: "Abbott",
        url: "/shaolin/abbott",
        date: "2026-01-02",
        draft: false,
        resolvedAlterEgo: "theabbott",
        musicUsages: [
          {
            type: "video",
            id: "one",
            artistTag: "mystery-group",
          },
        ],
      },
      {
        title: "Mixed",
        url: "/shaolin/mixed",
        date: "2026-01-03",
        draft: false,
        resolvedAlterEgo: "cardattack",
        musicUsages: [
          { type: "playlist", id: "PL1", alterEgo: "theabbott" },
          { type: "video", id: "skip", alterEgo: "cardattack" },
        ],
      },
    ];

    expect(collectCrateAppearances(posts as never)).toMatchObject([
      { type: "playlist", id: "PL1", chronicleUrl: "/shaolin/mixed" },
      {
        type: "video",
        artistTag: "mystery-group",
        chronicleUrl: "/shaolin/abbott",
      },
    ]);
  });
});

it("counts repeated credits under a canonical artist without assigning playlists", async () => {
  const { creditedAppearances } = await import("@/lib/music/crates");
  const row = {
    type: "video" as const,
    artistTag: "doom",
    chronicleTitle: "Music",
    chronicleUrl: "/shaolin/music",
    chronicleDate: "2026-01-01",
  };
  expect(
    creditedAppearances(
      [
        row,
        { ...row, artistTag: "alias" },
        { ...row, artistTag: undefined, type: "playlist" },
      ],
      new Map([["alias", "doom"]]),
    ),
  ).toEqual([{ slug: "doom", latest: row, count: 2, stories: 1 }]);
});
