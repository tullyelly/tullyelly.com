jest.mock("server-only", () => ({}));
jest.mock("contentlayer/generated", () => ({
  __esModule: true,
  allPosts: [],
}));

const getLcsSummaryFromDbMock = jest.fn();
const listLcsDaysFromDbMock = jest.fn();
const listLcsSummariesFromDbMock = jest.fn();

jest.mock("@/lib/lcs-db", () => ({
  getLcsSummaryFromDb: (...args: unknown[]) => getLcsSummaryFromDbMock(...args),
  listLcsDaysFromDb: (...args: unknown[]) => listLcsDaysFromDbMock(...args),
  listLcsSummariesFromDb: (...args: unknown[]) =>
    listLcsSummariesFromDbMock(...args),
}));

import {
  extractLcsSectionsWithOffsets,
  getLcsAttribute,
  getLcsNarrativeDays,
  getLcsPageData,
  getLcsSections,
  listLcsSummaries,
} from "@/lib/lcs-content";

beforeEach(() => {
  getLcsSummaryFromDbMock.mockReset();
  listLcsDaysFromDbMock.mockReset();
  listLcsSummariesFromDbMock.mockReset();

  getLcsSummaryFromDbMock.mockResolvedValue(null);
  listLcsDaysFromDbMock.mockResolvedValue([]);
  listLcsSummariesFromDbMock.mockResolvedValue([]);
});

describe("getLcsAttribute", () => {
  it("returns the normalized lcs attribute format", () => {
    expect(getLcsAttribute(" Indy Card Exchange ")).toBe(
      'lcs="indy-card-exchange"',
    );
  });
});

describe("extractLcsSectionsWithOffsets", () => {
  it.each(["2026-02-30", "2026-13-01", "2026-2-01", "", "yesterday"])(
    "rejects an invalid visit date %s",
    (date) => {
      expect(() =>
        extractLcsSectionsWithOffsets(
          `<ReleaseSection alterEgo="cardattack" lcs="shop" lcsDate="${date}" />`,
        ),
      ).toThrow("valid calendar date");
    },
  );

  it.each([
    'lcsDate="2026-11-27"',
    'lcs="shop" lcsDate={date}',
    'lcs="shop" lcsDate',
    'lcs="shop" lcsDate="2026-11-27" lcsDate="2026-11-28"',
  ])("rejects an orphan, dynamic or duplicate date: %s", (attributes) => {
    expect(() =>
      extractLcsSectionsWithOffsets(
        `<ReleaseSection alterEgo="cardattack" ${attributes} />`,
      ),
    ).toThrow("lcsDate requires lcs and exactly one string-literal date");
  });

  it("preserves a valid leap-day override on a self-closing section", () => {
    expect(
      extractLcsSectionsWithOffsets(
        `<ReleaseSection alterEgo="cardattack" lcs="shop" lcsDate='2024-02-29' />`,
      )[0],
    ).toMatchObject({ slug: "shop", lcsDate: "2024-02-29" });
  });

  it("extracts lcs-tagged sections and ignores shared review props", () => {
    const blockA = `<ReleaseSection alterEgo="cardattack" lcs="indy-card-exchange">\n  Day one\n</ReleaseSection>`;
    const blockB = `<ReleaseSection alterEgo="cardattack" lcs='iconic-sports-cards'>\n  Day two\n</ReleaseSection>`;
    const blockC = `<ReleaseSection alterEgo="cardattack" lcs="indy-card-exchange">\n  Day three\n</ReleaseSection>`;
    const blockD = `<ReleaseSection alterEgo="unclejimmy" review={{ type: "golden-age", id: "legacy-review-prop" }}>\n  Ignore me\n</ReleaseSection>`;
    const raw = `${blockA}\n\n${blockB}\n\n${blockC}\n\n${blockD}`;

    const sections = extractLcsSectionsWithOffsets(raw, {
      slug: "indy-card-exchange",
    });

    expect(sections).toHaveLength(2);
    expect(sections[0]?.mdx).toBe(blockA);
    expect(sections[0]?.slug).toBe("indy-card-exchange");
    expect(sections[1]?.mdx).toBe(blockC);
    expect(sections[1]?.slug).toBe("indy-card-exchange");
  });
});

describe("getLcsSections", () => {
  it("orders extracted sections by post date ascending", () => {
    const posts = [
      {
        slug: "later-visit",
        title: "Later Visit",
        url: "/shaolin/later-visit",
        date: "2026-02-16",
        body: {
          raw: `<ReleaseSection alterEgo="cardattack" lcs="indy-card-exchange">Later</ReleaseSection>`,
        },
      },
      {
        slug: "earlier-visit",
        title: "Earlier Visit",
        url: "/shaolin/earlier-visit",
        date: "2026-02-15",
        body: {
          raw: `<ReleaseSection alterEgo="cardattack" lcs="indy-card-exchange">Earlier</ReleaseSection>`,
        },
      },
    ];

    const sections = getLcsSections("indy-card-exchange", posts);

    expect(sections).toHaveLength(2);
    expect(sections[0]?.slug).toBe("indy-card-exchange");
    expect(sections[0]?.postSlug).toBe("earlier-visit");
    expect(sections[1]?.postSlug).toBe("later-visit");
  });
});

describe("getLcsNarrativeDays", () => {
  it("joins a later Chronicle to the earlier visit without changing its source date", async () => {
    listLcsDaysFromDbMock.mockResolvedValue([
      { visitDate: "2026-11-27" },
      { visitDate: "2026-11-28" },
    ]);
    const posts = [
      {
        slug: "tea-and-crumpets",
        url: "/shaolin/tea-and-crumpets",
        date: "2026-11-28T00:00:00.000Z",
        body: {
          raw: [
            '<ReleaseSection alterEgo="cardattack" lcs="meijer-sheboygan" lcsDate="2026-11-27"><TcdbSnapshot tag="mike" /></ReleaseSection>',
            '<ReleaseSection alterEgo="cardattack" lcs="meijer-sheboygan">Today</ReleaseSection>',
          ].join("\n"),
        },
      },
    ];

    const days = await getLcsNarrativeDays("meijer-sheboygan", posts);
    expect(days[0]?.sections).toHaveLength(1);
    expect(days[0]?.sections[0]).toMatchObject({
      lcsDate: "2026-11-27",
      postDate: "2026-11-28",
      postUrl: "/shaolin/tea-and-crumpets",
      sectionOrdinal: 1,
    });
    expect(days[0]?.sourcePosts[0]?.date).toBe("2026-11-28");
    expect(days[1]?.sections).toHaveLength(1);
    expect(days[1]?.sections[0]?.mdx).toContain("Today");
    expect(days[1]?.sections[0]?.sectionOrdinal).toBe(2);
  });

  it("does not create a visit day from a date override", async () => {
    listLcsDaysFromDbMock.mockResolvedValue([{ visitDate: "2026-11-28" }]);
    const days = await getLcsNarrativeDays("shop", [
      {
        slug: "later",
        url: "/shaolin/later",
        date: "2026-11-28",
        body: {
          raw: '<ReleaseSection alterEgo="cardattack" lcs="shop" lcsDate="2026-11-27" />',
        },
      },
    ]);
    expect(days).toEqual([
      { visitDate: "2026-11-28", sections: [], sourcePosts: [] },
    ]);
  });

  it("groups chronicle sections into DB-backed visit-day buckets", async () => {
    listLcsDaysFromDbMock.mockResolvedValue([
      { visitDate: "2026-02-14" },
      { visitDate: "2026-02-16" },
      { visitDate: "2026-02-17" },
    ]);

    const posts = [
      {
        slug: "indy-day-one",
        title: "Indy Day One",
        url: "/shaolin/indy-day-one",
        date: "2026-02-14",
        body: {
          raw: [
            `<ReleaseSection alterEgo="cardattack" lcs="indy-card-exchange">One</ReleaseSection>`,
            "",
            `<ReleaseSection alterEgo="cardattack" lcs="indy-card-exchange">Two</ReleaseSection>`,
          ].join("\n"),
        },
      },
      {
        slug: "indy-day-two",
        title: "Indy Day Two",
        url: "/shaolin/indy-day-two",
        date: "2026-02-16",
        body: {
          raw: `<ReleaseSection alterEgo="cardattack" lcs="indy-card-exchange">Three</ReleaseSection>`,
        },
      },
      {
        slug: "other-shop",
        title: "Other Shop",
        url: "/shaolin/other-shop",
        date: "2026-02-16",
        body: {
          raw: `<ReleaseSection alterEgo="cardattack" lcs="iconic-sports-cards">Ignore me</ReleaseSection>`,
        },
      },
    ];

    await expect(
      getLcsNarrativeDays("indy-card-exchange", posts),
    ).resolves.toEqual([
      {
        visitDate: "2026-02-14",
        sections: [
          expect.objectContaining({
            postSlug: "indy-day-one",
            postDate: "2026-02-14",
            sectionOrdinal: 1,
          }),
          expect.objectContaining({
            postSlug: "indy-day-one",
            postDate: "2026-02-14",
            sectionOrdinal: 2,
          }),
        ],
        sourcePosts: [
          {
            slug: "indy-day-one",
            title: "Indy Day One",
            url: "/shaolin/indy-day-one",
            date: "2026-02-14",
          },
        ],
      },
      {
        visitDate: "2026-02-16",
        sections: [
          expect.objectContaining({
            postSlug: "indy-day-two",
            postDate: "2026-02-16",
            sectionOrdinal: 1,
          }),
        ],
        sourcePosts: [
          {
            slug: "indy-day-two",
            title: "Indy Day Two",
            url: "/shaolin/indy-day-two",
            date: "2026-02-16",
          },
        ],
      },
      {
        visitDate: "2026-02-17",
        sections: [],
        sourcePosts: [],
      },
    ]);

    expect(listLcsDaysFromDbMock).toHaveBeenCalledWith("indy-card-exchange");
  });
});

describe("listLcsSummaries", () => {
  it("returns the DB-backed list for local card shops", async () => {
    listLcsSummariesFromDbMock.mockResolvedValue([
      {
        slug: "indy-card-exchange",
        name: "Indy Card Exchange",
        city: "Indianapolis",
        state: "IN",
        rating: 8.7,
        visitCount: 2,
        latestVisitDate: "2026-02-16",
      },
    ]);

    await expect(listLcsSummaries()).resolves.toEqual([
      {
        slug: "indy-card-exchange",
        name: "Indy Card Exchange",
        city: "Indianapolis",
        state: "IN",
        rating: 8.7,
        visitCount: 2,
        latestVisitDate: "2026-02-16",
      },
    ]);
  });
});

describe("getLcsPageData", () => {
  it("merges DB metadata with narrative days derived from chronicle content", async () => {
    getLcsSummaryFromDbMock.mockResolvedValue({
      slug: "indy-card-exchange",
      name: "Indy Card Exchange",
      city: "Indianapolis",
      state: "IN",
      rating: 8.7,
      url: "https://indycardexchange.com/",
      firstVisitDate: "2026-02-14",
      latestVisitDate: "2026-02-16",
      visitCount: 2,
    });
    listLcsDaysFromDbMock.mockResolvedValue([
      { visitDate: "2026-02-14" },
      { visitDate: "2026-02-16" },
    ]);

    const posts = [
      {
        slug: "indy-day-one",
        title: "Indy Day One",
        url: "/shaolin/indy-day-one",
        date: "2026-02-14",
        body: {
          raw: `<ReleaseSection alterEgo="cardattack" lcs="indy-card-exchange">Visit</ReleaseSection>`,
        },
      },
    ];

    const data = await getLcsPageData("indy-card-exchange", posts);

    expect(data).not.toBeNull();
    expect(data).toEqual({
      slug: "indy-card-exchange",
      name: "Indy Card Exchange",
      city: "Indianapolis",
      state: "IN",
      rating: 8.7,
      url: "https://indycardexchange.com/",
      firstVisitDate: "2026-02-14",
      latestVisitDate: "2026-02-16",
      visitCount: 2,
      days: [
        {
          visitDate: "2026-02-14",
          sections: [
            expect.objectContaining({
              postSlug: "indy-day-one",
              postDate: "2026-02-14",
              mdx: expect.stringContaining("Visit"),
            }),
          ],
          sourcePosts: [
            {
              slug: "indy-day-one",
              title: "Indy Day One",
              url: "/shaolin/indy-day-one",
              date: "2026-02-14",
            },
          ],
        },
        {
          visitDate: "2026-02-16",
          sections: [],
          sourcePosts: [],
        },
      ],
    });
  });

  it("returns null when no DB summary exists for the slug", async () => {
    const data = await getLcsPageData("404", []);
    expect(data).toBeNull();
  });
});

it("keeps repeated same-day shop visits distinct by original position", async () => {
  const visitDate = "2026-12-01";
  listLcsDaysFromDbMock.mockResolvedValue([{ visitDate }]);
  const visit =
    '<ReleaseSection alterEgo="cardattack" lcs="cardboard-legacy" />';
  const prefix = "🧱\n" + '<ReleaseSection alterEgo="mark2" />\n';
  const post = {
    date: visitDate,
    slug: "visits",
    url: "/shaolin/visits",
    body: { raw: prefix + visit + visit },
    passages: {
      mentions: [],
      sections: [0, 1].map((i) => ({
        ordinal: i + 2,
        offset: prefix.length + i * visit.length,
        persona: "cardattack" as const,
      })),
    },
  };
  const [day] = await getLcsNarrativeDays("cardboard-legacy", [post]);
  expect(day.sourcePosts.map((p) => p.url)).toEqual(
    [2, 3].map((n) => post.url + "#release-section-" + n),
  );
});
