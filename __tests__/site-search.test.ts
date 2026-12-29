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
