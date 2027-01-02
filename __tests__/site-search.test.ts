const mockTradeList = jest.fn();
jest.mock("@/lib/tcdb-trade-db", () => ({
  listTcdbTradesFromDb: () => mockTradeList(),
}));
const mockMetadata = jest.fn().mockResolvedValue(new Map());
jest.mock("@/lib/tags-server", () => ({
  getTagMetadataSnapshot: () => mockMetadata(),
}));
jest.mock("contentlayer/generated", () => ({ allPosts: [] }));
jest.mock("@/lib/db", () => ({ sql: jest.fn() }));
const mockTagAliases = jest.fn().mockResolvedValue(new Map());
jest.mock("@/lib/tag-aliases-server", () => ({
  getTagAliasSnapshot: () => mockTagAliases(),
  resolveCanonicalTagSlug: async (tag: string) => {
    const slug = tag.trim().toLowerCase().replace(/\s+/g, "-");
    return (await mockTagAliases()).get(slug) ?? slug;
  },
  listEquivalentTagSlugs: async (tags: string[]) => {
    const aliases: Map<string, string> = await mockTagAliases();
    return [
      ...new Set(
        tags.flatMap((tag) => {
          const canonical = aliases.get(tag) ?? tag;
          return [
            canonical,
            ...[...aliases]
              .filter(([, target]) => target === canonical)
              .map(([source]) => source),
          ];
        }),
      ),
    ];
  },
}));
import type { NavItem } from "@/types/nav";

const mockGetMenu = jest.fn();
const mockGetPublishedPosts = jest.fn();

jest.mock("server-only", () => ({}));
jest.mock("@/lib/menu/getMenu", () => ({
  getMenu: (...args: unknown[]) => mockGetMenu(...args),
}));
jest.mock("@/lib/blog", () => ({
  getPublishedPosts: (...args: unknown[]) => mockGetPublishedPosts(...args),
}));

import {
  rankSiteSearchDocuments,
  searchSite,
  searchResults,
  type SiteSearchDocument,
} from "@/lib/search/site-search";

const menuTree: NavItem[] = [
  {
    id: "persona.cardattack",
    kind: "persona",
    persona: "cardattack",
    label: "CardAttack",
    children: [
      {
        id: "page.clans",
        kind: "link",
        label: "Clans",
        href: "/cardattack/clans",
        keywords: ["teams"],
      },
    ],
  },
];

function post(overrides: Record<string, unknown> = {}) {
  return {
    title: "Collecting Stories",
    summary: "Notes from a lifetime of collecting cards.",
    tags: ["cards", "memories"],
    slug: "collecting-stories",
    url: "/shaolin/collecting-stories",
    resolvedAlterEgo: "cardattack",
    draft: false,
    ...overrides,
  };
}

describe("site search", () => {
  beforeEach(() => {
    mockTagAliases.mockResolvedValue(new Map());
    mockGetMenu.mockReset().mockResolvedValue({ tree: menuTree, index: {} });
    mockGetPublishedPosts.mockReset().mockReturnValue([post()]);
  });

  it("excludes a code-bearing menu link before ranking or related suggestions", async () => {
    mockGetMenu.mockResolvedValue({
      tree: [
        ...menuTree,
        {
          id: "stone",
          kind: "link",
          label: "HiddenCanary",
          href: "/s/" + "b".repeat(32),
          keywords: ["HiddenCanary"],
        },
      ],
    });
    expect(
      JSON.stringify(await searchResults("HiddenCanary", 10, true)),
    ).not.toMatch(/HiddenCanary|bbbbbbbb/i);
  });
  it("matches capability-filtered menu pages without exposing absent entries", async () => {
    expect(await searchSite("clans")).toEqual([
      expect.objectContaining({
        type: "page",
        title: "Clans",
        href: "/cardattack/clans",
      }),
    ]);
    expect(await searchSite("admin")).toEqual([]);
    expect(mockGetMenu).toHaveBeenCalled();
  });

  it.each([
    ["Collecting Stories", "title"],
    ["lifetime", "summary"],
    ["memories", "tag"],
  ])("matches a Chronicle by %s (%s)", async (query) => {
    expect(await searchSite(query)).toEqual([
      expect.objectContaining({
        type: "chronicle",
        href: "/shaolin/collecting-stories",
      }),
    ]);
  });

  it("defensively excludes draft Chronicles", async () => {
    mockGetPublishedPosts.mockReturnValue([
      post({ title: "Secret Draft", draft: true }),
    ]);
    expect(await searchSite("Secret Draft")).toEqual([]);
  });

  it("ranks exact title matches above weaker matches", () => {
    const documents: SiteSearchDocument[] = [
      {
        type: "chronicle",
        title: "Another entry",
        href: "/summary-match",
        description: "The search target appears here.",
        keywords: [],
      },
      {
        type: "page",
        title: "search target",
        href: "/title-match",
        description: "",
        keywords: [],
      },
    ];

    expect(
      rankSiteSearchDocuments(documents, " search   target ")[0].href,
    ).toBe("/title-match");
  });

  it("deduplicates canonical hrefs and applies the requested limit", () => {
    const documents: SiteSearchDocument[] = Array.from(
      { length: 5 },
      (_, index) => ({
        type: "page" as const,
        title: `Match ${index}`,
        href: index < 2 ? "/same" : `/match-${index}`,
        description: "",
        keywords: ["match"],
      }),
    );

    const results = rankSiteSearchDocuments(documents, "match", 4);
    expect(results).toHaveLength(4);
    expect(results.filter((result) => result.href === "/same")).toHaveLength(1);
  });

  it("returns no results for an empty query without loading sources", async () => {
    expect(await searchSite("   ")).toEqual([]);
    expect(mockGetMenu).not.toHaveBeenCalled();
    expect(mockGetPublishedPosts).not.toHaveBeenCalled();
  });
});

test("site search matches either spelling once without expanding restricted menu access", async () => {
  mockTagAliases.mockResolvedValue(new Map([["lebron-james", "king-james"]]));
  mockGetMenu.mockResolvedValue({ tree: [], index: {} });
  mockGetPublishedPosts.mockReturnValue([
    post({ tags: ["king-james", "lebron-james"] }),
  ]);
  expect(await searchSite("lebron-james")).toHaveLength(1);
  mockGetPublishedPosts.mockReturnValue([post({ tags: ["lebron-james"] })]);
  expect(await searchSite("king-james")).toHaveLength(1);
});

test.each(["doom vomitspit", "vomitspit doom"])(
  "multiword %s matches across fields below phrase matches",
  (query) => {
    const base = {
      type: "chronicle" as const,
      description: "A music note",
      keywords: ["doom"],
    };
    const results = rankSiteSearchDocuments(
      [
        { ...base, title: "vomitspit", href: "/shaolin/vomitspit" },
        { ...base, title: "unrelated", href: "/shaolin/unrelated" },
        { ...base, title: query, href: "/shaolin/exact", keywords: [] },
        {
          ...base,
          title: `Notes on ${query}`,
          href: "/shaolin/phrase",
          keywords: [],
        },
      ],
      query,
    );
    expect(results.map((result) => result.href)).toEqual([
      "/shaolin/exact",
      "/shaolin/phrase",
      "/shaolin/vomitspit",
    ]);
  },
);

test("direct links are complete and removed before limiting regular results", async () => {
  const directory = "/unclejimmy/squads";
  const data = new Map(
    Array.from({ length: 6 }, (_, i) => {
      const slug = "team-" + i;
      return [
        slug,
        {
          slug,
          displayName: "Team " + i,
          href: directory + "/" + slug,
          hrefKind: "squad",
          isClickable: true,
          meta: {
            identity: {
              kind: "group",
              contexts: { unclejimmy: { role: "squad" } },
            },
          },
        },
      ];
    }),
  );
  mockMetadata.mockResolvedValueOnce(data);
  mockGetMenu.mockResolvedValueOnce({
    tree: [directory, directory + "/team-0/"].map((href) => ({
      kind: "link",
      id: href,
      label: "Team",
      href,
    })),
  });
  mockGetPublishedPosts.mockReturnValueOnce([]);
  const { identities, results } = await searchResults("team", 1);
  expect(identities).toHaveLength(6);
  expect(results.map((r) => r.href)).toEqual([directory]);
});

test("metadata failure preserves regular results and empty input skips work", async () => {
  mockMetadata.mockClear().mockRejectedValueOnce(new Error("offline"));
  mockGetMenu.mockResolvedValue({ tree: menuTree });
  mockGetPublishedPosts.mockReturnValue([post()]);
  expect(await searchResults(" ")).toEqual({ identities: [], results: [] });
  expect(mockMetadata).not.toHaveBeenCalled();
  const warning = jest.spyOn(console, "warn").mockImplementation(() => {});
  try {
    const result = await searchResults("teams");
    expect(result.identities).toEqual([]);
    expect(result.results[0]?.href).toBe("/cardattack/clans");
    expect(mockMetadata).toHaveBeenCalledTimes(1);
  } finally {
    warning.mockRestore();
  }
});

test("a missing menu fails closed and still allows published prose", async () => {
  mockGetMenu.mockRejectedValueOnce(new Error("unavailable"));
  mockGetPublishedPosts.mockReturnValue([post()]);
  expect(await searchResults("collecting")).toMatchObject({
    partial: true,
    results: [{ id: "/shaolin/collecting-stories" }],
  });
});

test("dojo baseline over published fixtures", async () => {
  const fs = await import("node:fs");
  const dir = ".contentlayer/generated/Post";
  const posts = fs
    .readdirSync(dir)
    .filter((file) => file.endsWith(".mdx.json"))
    .map((file) => JSON.parse(fs.readFileSync(dir + "/" + file, "utf8")))
    .filter((p) => !p.draft);
  mockGetPublishedPosts.mockReset().mockReturnValue(posts);
  mockGetMenu.mockReset().mockResolvedValue({
    tree: [
      "/cardattack/homies",
      "/theabbott/homies",
      "/shaolin/tags",
      "/unclejimmy/table-schema",
    ].map((href) => ({
      id: href,
      href,
      label: href.split("/").pop(),
      kind: "link",
    })),
  });
  mockMetadata.mockClear();
  mockTagAliases.mockClear();
  const queries = [
    "homies",
    "restaurant reviews",
    "Giannis",
    "Greek Freak",
    "Giannis Lovefest",
    "Giannnis",
    "doom vomitspit",
    "random sock",
    "30732",
    "880998",
    "2001 Upper Deck",
    "Cardboard Legacy",
    "zzzqxunfindable",
  ];
  const times = [];
  for (let pass = 0; pass < 4; pass++) {
    const start = performance.now();
    for (const query of queries) {
      const { results } = await searchResults(query);
      if (!pass && process.env.DOJO_BENCH)
        console.info(
          query,
          results.length,
          results[0]?.href,
          results[0]?.passages,
          Buffer.byteLength(
            JSON.stringify(
              results.slice(0, 5).map(({ title, href }) => ({ title, href })),
            ),
          ),
        );
      if (query === "zzzqxunfindable") expect(results).toEqual([]);
    }
    times.push(Math.round(performance.now() - start));
  }
  expect(mockGetMenu).toHaveBeenCalledTimes(52);
  if (process.env.DOJO_BENCH)
    console.info(
      posts.length,
      times,
      [mockGetMenu, mockGetPublishedPosts, mockMetadata, mockTagAliases].map(
        (mock) => mock.mock.calls.length,
      ),
    );
});

test.each([
  ["random sock", "vomitspit", 1],
  ["30732", "brickhead", 2],
  ["880998", "lost", 4],
  ["2001 Upper Deck", "lost", 4],
  ["Cardboard Legacy", "kohler", 4],
] as const)("published %s has a proven passage", async (query, slug, n) => {
  const fs = await import("node:fs");
  mockGetPublishedPosts.mockReturnValueOnce([
    JSON.parse(
      fs.readFileSync(
        ".contentlayer/generated/Post/chronicles__" + slug + ".mdx.json",
        "utf8",
      ),
    ),
  ]);
  const [hit] = await searchSite(query);
  expect(hit.passages).toContain("/shaolin/" + slug + "#release-section-" + n);
  expect(hit).not.toHaveProperty("source");
});

test("typos recover a name, never another trade", async () => {
  mockGetPublishedPosts.mockReturnValue([
    post({ title: "Giannis Lovefest", tags: ["880998"] }),
  ]);
  expect(await searchResults("Giannnis")).toMatchObject({
    correction: "Giannis",
    results: [{ title: "Giannis Lovefest" }],
  });
  expect(await searchSite("88099")).toEqual([]);
  expect(await searchSite("880999")).toEqual([]);
  expect(await searchSite("Giánnis-lovefest")).toHaveLength(1);
});

test("the complete corpus retains exact destinations without duplicate posts", async () => {
  const fs = await import("node:fs");
  const dir = ".contentlayer/generated/Post/";
  const published = fs
    .readdirSync(dir)
    .filter((file) => file.endsWith(".mdx.json"))
    .map((file) => JSON.parse(fs.readFileSync(dir + file, "utf8")))
    .filter((p) => !p.draft);
  mockGetPublishedPosts.mockReturnValue(published);
  for (const [term, slug] of [
    ["random sock", "vomitspit"],
    ["30732", "brickhead"],
    ["880998", "lost"],
    ["2001 Upper Deck", "lost"],
    ["Cardboard Legacy", "kohler"],
    ["Giannis Lovefest", "giannis-lovefest"],
    ["vomitspit doom", "vomitspit"],
  ]) {
    const rows = await searchSite(term);
    expect(rows[0].href).toBe("/shaolin/" + slug);
    expect(new Set(rows.map((r) => r.href)).size).toBe(rows.length);
  }
});

test("an authored word beats a similar title and retains the Unicode excerpt", async () => {
  mockGetMenu.mockResolvedValueOnce({ tree: [] });
  mockGetPublishedPosts.mockReturnValueOnce([
    post({
      title: "Carts",
      tags: [],
      summary: "",
      passages: {
        sections: [{ ordinal: 1, persona: "cardattack" }],
        search: [
          { ordinal: 1, text: "Café!!! ".repeat(200) + "cards in the drawer" },
        ],
      },
    }),
  ]);
  const result = await searchResults("cards");
  expect(result.correction).toBeUndefined();
  expect(result.results[0].description).toContain("cards in the drawer");
});

test("GTA VI joins a published review to its original fourth section", async () => {
  const fs = await import("node:fs");
  const story = JSON.parse(
    fs.readFileSync(
      ".contentlayer/generated/Post/chronicles__interviews.mdx.json",
      "utf8",
    ),
  );
  mockGetPublishedPosts.mockReturnValue([story]);
  mockGetMenu.mockResolvedValue({
    tree: [
      {
        href: "/unclejimmy/call-a-save-point",
        id: "games",
        kind: "link",
        label: "Save point",
      },
    ],
  });
  const hits = await searchSite("GTA VI");
  expect(hits.map((r) => r.href)).toContain(
    "/unclejimmy/call-a-save-point/gta-vi",
  );
  expect(hits.find((r) => r.type === "chronicle")?.passages).toContain(
    "/shaolin/interviews#release-section-4",
  );
});

test("mixed source ranking and graceful outage over published posts", async () => {
  const fs = await import("node:fs");
  const directory = ".contentlayer/generated/Post/";
  const posts = fs
    .readdirSync(directory)
    .filter((f) => f.endsWith(".mdx.json"))
    .map((f) => JSON.parse(fs.readFileSync(directory + f, "utf8")))
    .filter((p) => !p.draft);
  mockGetPublishedPosts.mockReturnValue(posts);
  const read = mockTradeList;
  const paths = [
    "/cardattack/tcdb-trades",
    "/theabbott/crates",
    "/unclejimmy/table-schema",
    "/unclejimmy/call-a-save-point",
    "/unclejimmy/golden-age",
  ];
  mockGetMenu.mockResolvedValue({
    tree: paths.map((href) => ({
      href,
      id: href,
      kind: "link",
      label: href.split("/").pop(),
    })),
  });
  const rows = Array.from({ length: 250 }, (_, i) => ({
    tradeId: String(880998 + i),
    partner: "Fixture user",
    status: "Completed",
    startDate: "2025-01-01",
    tradePartnerId: 7,
    sectionCount: 1,
    cardsSent: 1,
    cardsReceived: 1,
    totalCardsExchanged: 2,
  }));
  const queries = process.env.DOJO_BENCH
    ? [
        "homies",
        "restaurant reviews",
        "Giannis",
        "Greek Freak",
        "Giannis Lovefest",
        "Giannnis",
        "doom vomitspit",
        "random sock",
        "30732",
        "880998",
        "2001 Upper Deck",
        "Cardboard Legacy",
        "zzzqxunfindable",
      ]
    : ["880998"];
  try {
    for (const failing of [false, true]) {
      if (failing) read.mockRejectedValue(new Error("offline"));
      else read.mockResolvedValue(rows);
      const times = [];
      let bytes = 0;
      for (let i = 0; i < (process.env.DOJO_BENCH ? 4 : 1); i++) {
        const start = performance.now();
        for (const q of queries) {
          const { results, partial } = await searchResults(q);
          expect(partial).toBe(failing);
          if (q === "880998") {
            expect(results[0].href).toBe(
              failing ? "/shaolin/lost" : "/cardattack/tcdb-trades/880998",
            );
            expect(
              results.filter((r) => r.href === "/shaolin/lost"),
            ).toHaveLength(1);
            bytes = Buffer.byteLength(
              JSON.stringify(
                results.slice(0, 5).map(({ title, href }) => ({ title, href })),
              ),
            );
          }
        }
        times.push(Math.round(performance.now() - start));
      }
      expect(read).toHaveBeenCalledTimes(times.length * queries.length);
      if (process.env.DOJO_BENCH)
        console.info("mixed", failing, times, bytes, read.mock.calls.length);
      read.mockClear();
    }
  } finally {
    read.mockReset();
  }
});

test("a shared partner finds two original passages and leaves no labels after access changes", async () => {
  const fs = await import("node:fs");
  const story = JSON.parse(
    fs.readFileSync(
      ".contentlayer/generated/Post/chronicles__lost.mdx.json",
      "utf8",
    ),
  );
  mockGetPublishedPosts.mockReturnValue([story]);
  const href = "/cardattack/tcdb-trades";
  mockGetMenu.mockResolvedValue({
    tree: [{ id: href, href, kind: "link", label: "Trades" }],
  });
  mockTradeList.mockResolvedValue(
    ["880998", "910272"].map((tradeId) => ({
      tradeId,
      partner: "uniqueFixturePartner",
      status: "Completed",
    })),
  );
  const hits = await searchSite("uniqueFixturePartner");
  expect(hits.filter((r) => r.type === "record")).toHaveLength(2);
  expect(hits.find((r) => r.href === "/shaolin/lost")?.passages).toEqual([
    "/shaolin/lost#release-section-4",
    "/shaolin/lost#release-section-5",
  ]);
  mockGetMenu.mockResolvedValue({ tree: [] });
  expect(await searchSite("uniqueFixturePartner")).toEqual([]);
  expect(mockTradeList).toHaveBeenCalledTimes(1);
});
test("caption-only, alt-only and amendment text return one story with exact jumps", async () => {
  const { inferPassages } = await import("@/lib/chronicle-passages");
  const gallery = {
    type: "mdxJsxFlowElement",
    name: "FolderImageCarousel",
    attributes: [
      {
        name: "descriptions",
        value: JSON.stringify({
          "unsearchable.webp": {
            alt: "Sunlit rafters",
            caption: "Final whistle",
          },
          "absent.webp": { caption: "Secret fallback" },
        }),
      },
    ],
  };
  const section = {
    type: "mdxJsxFlowElement",
    name: "ReleaseSection",
    attributes: [{ name: "alterEgo", value: "cardattack" }],
    children: [
      gallery,
      {
        type: "mdxJsxFlowElement",
        name: "ScrollAmendment",
        children: [{ type: "text", value: "revised explanation" }],
      },
    ],
  };
  const passages = inferPassages(
    { children: [section, section] },
    "collecting-stories",
    [
      "/images/optimus/collecting-stories/unsearchable.webp",
      "/images/optimus/other/absent.webp",
    ],
  );
  mockGetPublishedPosts.mockReturnValue([post({ passages })]);
  mockGetMenu.mockResolvedValue({ tree: [] });
  for (const q of ["Final whistle", "Sunlit rafters", "revised explanation"]) {
    const hits = await searchSite(q);
    expect(hits).toHaveLength(1);
    expect(hits[0].passages).toEqual(
      [1, 2].map((n) => "/shaolin/collecting-stories#release-section-" + n),
    );
  }
  expect(await searchSite("unsearchable")).toEqual([]);
  expect(await searchSite("Secret fallback")).toEqual([]);
});

test.each(["Giannis Bucks", "Bucks Giannis"])(
  "intersects verified subject tags ahead of ordinary hits for %s",
  async (q) => {
    const directory = "/unclejimmy/squads";
    mockGetMenu.mockResolvedValueOnce({
      tree: [directory, "/shaolin/tags"].map((href) => ({
        kind: "link",
        id: href,
        label: "Browse",
        href,
      })),
    });
    mockMetadata.mockResolvedValueOnce(
      new Map(
        [
          ["freak", "Giannis Antetokounmpo"],
          ["bucks-n-six", "Milwaukee Bucks"],
        ].map(([slug, displayName]) => [
          slug,
          {
            slug,
            displayName,
            href: directory + "/" + slug,
            hrefKind: "squad",
            isClickable: true,
            meta: {
              identity: {
                kind: "group",
                contexts: { unclejimmy: { role: "squad" } },
              },
            },
          },
        ]),
      ),
    );
    mockGetPublishedPosts.mockReturnValueOnce([
      post({ tags: ["freak", "bucks-n-six"] }),
      post({ title: q, slug: "other", url: "/shaolin/other" }),
    ]);
    const result = await searchResults(q);
    expect(result.sharedCount).toBe(1);
    expect(result.results.map((r) => r.title)).toEqual([
      "Collecting Stories",
      q,
    ]);
    expect(result.remove).toHaveLength(2);
  },
);

test("published relevance benchmark distinguishes joint tags, exact labels, aliases and restricted identities", async () => {
  const fs = await import("node:fs");
  const posts = JSON.parse(
    fs.readFileSync(".contentlayer/generated/Post/_index.json", "utf8"),
  ).filter((p: { draft?: boolean }) => !p.draft);
  mockGetPublishedPosts.mockReturnValue(posts);
  mockGetMenu.mockResolvedValue({
    tree: [
      "/shaolin/tags",
      "/cardattack/homies",
      "/cardattack/clans",
      "/unclejimmy/squads",
    ].map((href) => ({
      id: href,
      label: href.split("/").pop(),
      href,
      kind: "link",
    })),
  });
  const identities = [
    ["freak", "Giannis Antetokounmpo", "cardattack", "homie"],
    ["bucks-n-six", "Milwaukee Bucks", "cardattack", "clan"],
    ["giannis-lovefest", "Giannis Lovefest", "unclejimmy", "squad"],
    ["hidden-subject", "PrivateFixtureName", "cardattack", "homie"],
  ];
  const data = new Map<string, unknown>();
  for (const [slug, displayName, context, role] of identities)
    data.set(slug, {
      slug,
      displayName,
      isClickable: slug !== "hidden-subject",
      hrefKind: role,
      href: "/" + context + "/" + role + "s/" + slug,
      meta: {
        identity: {
          kind: role === "homie" ? "person" : "group",
          contexts: { [context]: { role } },
        },
      },
    });
  data.set("player-alias", {
    slug: "player-alias",
    displayName: "Fixture Greek",
    isClickable: true,
  });
  mockTagAliases.mockResolvedValue(new Map([["player-alias", "freak"]]));
  mockMetadata.mockResolvedValue(data);
  const { sql } = await import("@/lib/db");
  jest.mocked(sql).mockResolvedValue([]);
  const start = performance.now();
  const joint = await searchResults("Giannis Bucks");
  const reverse = await searchResults("Bucks Giannis");
  expect(joint.results.map((r) => r.id)).toEqual(
    reverse.results.map((r) => r.id),
  );
  expect(joint.sharedCount).toBe(
    posts.filter(
      (p: { tags: string[] }) =>
        p.tags.includes("freak") && p.tags.includes("bucks-n-six"),
    ).length,
  );
  expect(joint.results[0].reason).toContain("Same section");
  expect(new Set(joint.results.map((r) => r.id)).size).toBe(
    joint.results.length,
  );
  expect(joint.results.some((r) => r.href === "/shaolin/lost")).toBe(false);
  const use = await searchResults("our boi");
  expect(
    use.results.find((r) => r.href === "/shaolin/manager")?.reason,
  ).toContain("Written as");
  expect(
    use.results
      .filter((r) => r.reason.startsWith("Written as"))
      .map((r) => r.href),
  ).not.toContain("/shaolin/lost");
  expect(
    (await searchResults("Fixture Greek")).results.some((r) =>
      r.reason.startsWith("Alias for"),
    ),
  ).toBe(true);
  expect((await searchResults("PrivateFixtureName")).identities).toHaveLength(
    0,
  );
  expect((await searchResults("Giannis Lovefest")).identities[0].slug).toBe(
    "giannis-lovefest",
  );
  if (process.env.DOJO_BENCH)
    console.info(
      "connected",
      Math.round(performance.now() - start),
      joint.sharedCount,
      joint.results[0].href,
      Buffer.byteLength(
        JSON.stringify(
          joint.results.slice(0, 5).map(({ title, href }) => ({ title, href })),
        ),
      ),
    );
});
