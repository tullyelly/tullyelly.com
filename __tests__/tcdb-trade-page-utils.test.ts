jest.mock("server-only", () => ({}));
jest.mock("contentlayer/generated", () => ({
  __esModule: true,
  allPosts: [],
}));

const getTcdbTradeCardCountsFromDbMock = jest.fn();
const listTcdbTradeDaysFromDbMock = jest.fn();
const listTcdbTradesFromDbMock = jest.fn();

jest.mock("@/lib/tcdb-trade-db", () => ({
  getTcdbTradeCardCountsFromDb: (...args: unknown[]) =>
    getTcdbTradeCardCountsFromDbMock(...args),
  listTcdbTradeDaysFromDb: (...args: unknown[]) =>
    listTcdbTradeDaysFromDbMock(...args),
  listTcdbTradesFromDb: (...args: unknown[]) =>
    listTcdbTradesFromDbMock(...args),
}));

import {
  extractTradeSectionsFromRaw,
  getTcdbTradeCardCounts,
  getTcdbTradeNarrativeDays,
  getTcdbProfileUrl,
  getTcdbTradeSections,
  listTcdbTrades,
} from "@/lib/tcdb-trades";

beforeEach(() => {
  getTcdbTradeCardCountsFromDbMock.mockReset();
  listTcdbTradeDaysFromDbMock.mockReset();
  listTcdbTradesFromDbMock.mockReset();
  getTcdbTradeCardCountsFromDbMock.mockResolvedValue({});
  listTcdbTradeDaysFromDbMock.mockResolvedValue([]);
  listTcdbTradesFromDbMock.mockResolvedValue([]);
});

describe("extractTradeSectionsFromRaw", () => {
  it("extracts a single ReleaseSection block from raw MDX", () => {
    const tradeId = "123";
    const block = `<ReleaseSection alterEgo="mark2" tcdbTradeId="${tradeId}">\n  Hello\n</ReleaseSection>`;
    const raw = `Intro\n${block}\nOutro`;

    const sections = extractTradeSectionsFromRaw(raw, tradeId);

    expect(sections).toEqual([{ kind: "original", mdx: block }]);
  });

  it("extracts multiple blocks and filters by tradeId", () => {
    const tradeId = "222";
    const otherId = "111";
    const blockA = `<ReleaseSection alterEgo="mark2" tcdbTradeId="${otherId}">\n  One\n</ReleaseSection>`;
    const blockB = `<ReleaseSection alterEgo="mark2" tcdbTradeId="${tradeId}">\n  Two\n</ReleaseSection>`;
    const raw = `${blockA}\n\n${blockB}`;

    const sections = extractTradeSectionsFromRaw(raw, tradeId);

    expect(sections).toHaveLength(1);
    expect(sections[0]?.mdx).toBe(blockB);
  });

  it("detects completed attributes on ReleaseSection tags", () => {
    const tradeId = "333";
    const block = `<ReleaseSection alterEgo="mark2" tcdbTradeId="${tradeId}" completed>\n  Done\n</ReleaseSection>`;

    const sections = extractTradeSectionsFromRaw(block, tradeId);

    expect(sections).toHaveLength(1);
    expect(sections[0]?.kind).toBe("completed");
  });
});

describe("getTcdbTradeSections", () => {
  it("orders original before completed based on DB trade-day sides", async () => {
    const tradeId = "444";
    listTcdbTradeDaysFromDbMock.mockResolvedValue([
      { tradeDate: "2024-01-01", side: "sent" },
      { tradeDate: "2024-02-01", side: "sent" },
      { tradeDate: "2024-02-15", side: "received" },
      { tradeDate: "2024-03-01", side: "received" },
    ]);

    const posts = [
      {
        slug: "later-original",
        url: "/shaolin/later-original",
        date: "2024-02-01",
        body: {
          raw: `<ReleaseSection alterEgo="mark2" tcdbTradeId="${tradeId}">Later</ReleaseSection>`,
        },
      },
      {
        slug: "earlier-original",
        url: "/shaolin/earlier-original",
        date: "2024-01-01",
        body: {
          raw: `<ReleaseSection alterEgo="mark2" tcdbTradeId="${tradeId}">Earlier</ReleaseSection>`,
        },
      },
      {
        slug: "completed-early",
        url: "/shaolin/completed-early",
        date: "2024-02-15",
        body: {
          raw: `<ReleaseSection alterEgo="mark2" tcdbTradeId="${tradeId}">Early</ReleaseSection>`,
        },
      },
      {
        slug: "completed-late",
        url: "/shaolin/completed-late",
        date: "2024-03-01",
        body: {
          raw: `<ReleaseSection alterEgo="mark2" tcdbTradeId="${tradeId}">Late</ReleaseSection>`,
        },
      },
    ];

    const sections = await getTcdbTradeSections(tradeId, posts);

    expect(sections.map((section) => section.kind)).toEqual([
      "original",
      "original",
      "completed",
      "completed",
    ]);
    expect(sections[0]?.postSlug).toBe("earlier-original");
    expect(sections[1]?.postSlug).toBe("later-original");
    expect(sections[2]?.postSlug).toBe("completed-late");
    expect(sections[3]?.postSlug).toBe("completed-early");
    expect(listTcdbTradeDaysFromDbMock).toHaveBeenCalledWith(tradeId);
  });

  it("renders multiple sections for the same tradeId in a single post", async () => {
    const tradeId = "555";
    listTcdbTradeDaysFromDbMock.mockResolvedValue([
      { tradeDate: "2024-01-10", side: "sent" },
    ]);

    const post = {
      slug: "double-trade",
      url: "/shaolin/double-trade",
      date: "2024-01-10",
      body: {
        raw: [
          `<ReleaseSection alterEgo="mark2" tcdbTradeId="${tradeId}">`,
          "  First block",
          "</ReleaseSection>",
          "",
          `<ReleaseSection alterEgo="mark2" tcdbTradeId="${tradeId}">`,
          "  Second block",
          "</ReleaseSection>",
        ].join("\n"),
      },
    };

    const sections = await getTcdbTradeSections(tradeId, [post]);

    expect(sections).toHaveLength(2);
    expect(sections[0]?.mdx).toContain("First block");
    expect(sections[1]?.mdx).toContain("Second block");
  });

  it("falls back to authored completed attrs when DB day metadata is missing", async () => {
    const tradeId = "666";
    const post = {
      slug: "completed-trade",
      url: "/shaolin/completed-trade",
      date: "2024-02-10",
      body: {
        raw: [
          `<ReleaseSection alterEgo="mark2" tcdbTradeId="${tradeId}" completed>`,
          "  First complete",
          "</ReleaseSection>",
          "",
          `<ReleaseSection alterEgo="mark2" tcdbTradeId="${tradeId}" completed>`,
          "  Second complete",
          "</ReleaseSection>",
        ].join("\n"),
      },
    };

    const sections = await getTcdbTradeSections(tradeId, [post]);

    expect(sections).toHaveLength(2);
    expect(sections[0]?.mdx).toContain("First complete");
    expect(sections[1]?.mdx).toContain("Second complete");
    expect(sections[0]?.kind).toBe("completed");
    expect(sections[1]?.kind).toBe("completed");
  });

  it("treats archived DB trade-day sides as completed sections", async () => {
    const tradeId = "667";
    listTcdbTradeDaysFromDbMock.mockResolvedValue([
      { tradeDate: "2024-03-20", side: "archived" },
    ]);

    const post = {
      slug: "archived-trade",
      url: "/shaolin/archived-trade",
      date: "2024-03-20",
      body: {
        raw: `<ReleaseSection alterEgo="mark2" tcdbTradeId="${tradeId}">Archived</ReleaseSection>`,
      },
    };

    const sections = await getTcdbTradeSections(tradeId, [post]);

    expect(sections).toHaveLength(1);
    expect(sections[0]?.kind).toBe("completed");
    expect(sections[0]?.postSlug).toBe("archived-trade");
  });
});

describe("getTcdbTradeNarrativeDays", () => {
  it("groups chronicle sections into DB-backed day buckets", async () => {
    const tradeId = "777";
    listTcdbTradeDaysFromDbMock.mockResolvedValue([
      { tradeDate: "2024-01-10", side: "sent" },
      { tradeDate: "2024-01-12", side: "sent" },
      { tradeDate: "2024-01-18", side: "received" },
    ]);

    const posts = [
      {
        slug: "sent-day",
        title: "Sent Day",
        url: "/shaolin/sent-day",
        date: "2024-01-10T06:00:00Z",
        body: {
          raw: `<ReleaseSection alterEgo="mark2" tcdbTradeId="${tradeId}">Sent</ReleaseSection>`,
        },
      },
      {
        slug: "received-day",
        title: "Received Day",
        url: "/shaolin/received-day",
        date: "2024-01-18T06:00:00Z",
        body: {
          raw: [
            `<ReleaseSection alterEgo="mark2" tcdbTradeId="${tradeId}">`,
            "  First block",
            "</ReleaseSection>",
            "",
            `<ReleaseSection alterEgo="mark2" tcdbTradeId="${tradeId}">`,
            "  Second block",
            "</ReleaseSection>",
          ].join("\n"),
        },
      },
    ];

    const days = await getTcdbTradeNarrativeDays(tradeId, posts);

    expect(days).toHaveLength(3);
    expect(days[0]).toMatchObject({
      tradeDate: "2024-01-10",
      side: "sent",
    });
    expect(days[0]?.sections).toHaveLength(1);
    expect(days[0]?.sourcePosts).toEqual([
      {
        slug: "sent-day",
        title: "Sent Day",
        url: "/shaolin/sent-day",
        date: "2024-01-10",
      },
    ]);
    expect(days[1]?.sections).toEqual([]);
    expect(days[1]?.sourcePosts).toEqual([]);
    expect(days[2]?.sections).toHaveLength(2);
    expect(days[2]?.sourcePosts).toEqual([
      {
        slug: "received-day",
        title: "Received Day",
        url: "/shaolin/received-day",
        date: "2024-01-18",
      },
    ]);
  });

  it("groups archived chronicle sections into archived day buckets", async () => {
    const tradeId = "778";
    listTcdbTradeDaysFromDbMock.mockResolvedValue([
      { tradeDate: "2024-03-20", side: "archived" },
    ]);

    const posts = [
      {
        slug: "archived-trade",
        title: "Archived Trade",
        url: "/shaolin/archived-trade",
        date: "2024-03-20T06:00:00Z",
        body: {
          raw: `<ReleaseSection alterEgo="mark2" tcdbTradeId="${tradeId}">Archived</ReleaseSection>`,
        },
      },
    ];

    const days = await getTcdbTradeNarrativeDays(tradeId, posts);

    expect(days).toHaveLength(1);
    expect(days[0]).toMatchObject({
      tradeDate: "2024-03-20",
      side: "archived",
    });
    expect(days[0]?.sections).toHaveLength(1);
    expect(days[0]?.sections[0]?.kind).toBe("completed");
    expect(days[0]?.sourcePosts).toEqual([
      {
        slug: "archived-trade",
        title: "Archived Trade",
        url: "/shaolin/archived-trade",
        date: "2024-03-20",
      },
    ]);
  });
});

describe("getTcdbProfileUrl", () => {
  it("builds the TCDB partner profile URL with encoding", () => {
    expect(getTcdbProfileUrl("collect a/set")).toBe(
      "https://www.tcdb.com/Profile.cfm/collect%20a%2Fset",
    );
  });
});

describe("listTcdbTrades", () => {
  it("reads received and sent card counts from the DB helper", async () => {
    getTcdbTradeCardCountsFromDbMock.mockResolvedValue({
      received: 5,
      sent: 3,
      total: 8,
    });

    await expect(getTcdbTradeCardCounts("111111")).resolves.toEqual({
      received: 5,
      sent: 3,
      total: 8,
    });
    expect(getTcdbTradeCardCountsFromDbMock).toHaveBeenCalledWith("111111");
  });

  it("returns DB-backed list summaries", async () => {
    listTcdbTradesFromDbMock.mockResolvedValue([
      {
        tradeId: "222222",
        startDate: "2024-03-05",
        partner: "beta-partner",
        sectionCount: 1,
        status: "Open",
      },
      {
        tradeId: "111111",
        startDate: "2024-01-01",
        endDate: "2024-02-10",
        partner: "first-partner",
        received: 5,
        sent: 3,
        sectionCount: 2,
        status: "Completed",
        total: 8,
      },
    ]);

    await expect(listTcdbTrades()).resolves.toEqual([
      {
        tradeId: "222222",
        startDate: "2024-03-05",
        partner: "beta-partner",
        sectionCount: 1,
        status: "Open",
      },
      {
        tradeId: "111111",
        startDate: "2024-01-01",
        endDate: "2024-02-10",
        partner: "first-partner",
        received: 5,
        sent: 3,
        sectionCount: 2,
        status: "Completed",
        total: 8,
      },
    ]);
    expect(listTcdbTradesFromDbMock).toHaveBeenCalledTimes(1);
  });
});

test("later measurements and exact trade passages do not invent package days", async () => {
  listTcdbTradeDaysFromDbMock.mockResolvedValue([
    { tradeDate: "2026-05-13", side: "received" },
  ]);
  const days = await getTcdbTradeNarrativeDays(
    "899599",
    ["13", "14", "16"].map((day) => ({
      slug: day,
      url: "/" + day,
      date: "2026-05-" + day,
      body: {
        raw: '<ReleaseSection alterEgo="cardattack" tcdbTradeId="899599">sorting</ReleaseSection>',
      },
    })),
    [
      { tradeDate: "2026-05-14", side: "measurement" },
      { tradeDate: "2026-05-17", side: "measurement" },
    ],
  );
  expect(days.map((d) => d.side)).toEqual([
    "received",
    "measurement",
    "story",
    "measurement",
  ]);
  expect(days.map((d) => d.sections.length)).toEqual([1, 1, 1, 0]);
});
