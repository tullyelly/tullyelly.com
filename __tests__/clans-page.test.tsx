jest.mock("@/lib/tag-aliases-server", () => ({
  getTagAliasSnapshot: async () => new Map([["milwaukee", "bucks"]]),
}));
jest.mock("contentlayer/generated", () => ({
  allPosts: [
    {
      slug: "first",
      personTagUsages: ["milwaukee", "bucks", "packers"].map((tag) => ({
        tag,
        displayName: tag,
      })),
    },
    { slug: "second", clanTagUsages: [{ tag: "bucks", displayName: "Bucks" }] },
    {
      slug: "third",
      draft: true,
      personTagUsages: [{ tag: "bucks", displayName: "Bucks" }],
    },
  ],
}));
import { fireEvent, render, screen, within } from "@testing-library/react";

const mockGetTcdbClanCollectionScoreboard = jest.fn();
const mockListTcdbClanRankings = jest.fn();

jest.mock("server-only", () => ({}));
jest.mock("next/cache", () => ({
  unstable_cache: (fn: () => unknown) => fn,
}));
jest.mock("next/navigation", () => ({
  usePathname: () => "/cardattack/clans",
  useRouter: () => ({ replace: jest.fn() }),
  useSearchParams: () =>
    new URLSearchParams("q=cream&sport=football&trend=up&page=3&pageSize=20"),
}));
jest.mock("@/lib/data/tcdb", () => ({
  isTrend: (value: string | null | undefined) =>
    value === "up" || value === "down" || value === "flat",
}));
jest.mock("@/lib/data/tcdb-clans", () => ({
  getTcdbClanCollectionScoreboard: (...args: unknown[]) =>
    mockGetTcdbClanCollectionScoreboard(...args),
  listTcdbClanRankings: (...args: unknown[]) =>
    mockListTcdbClanRankings(...args),
}));

import { renderTcdbClanRankingsPage } from "@/app/cardattack/clans/renderTcdbClanRankingsPage";

describe("Clans landing page", () => {
  beforeEach(() => {
    mockGetTcdbClanCollectionScoreboard.mockReset();
    mockListTcdbClanRankings.mockReset();

    mockGetTcdbClanCollectionScoreboard.mockResolvedValue({
      measurements: [
        {
          slug: "bucks",
          name: "Bucks",
          sport: "basketball",
          card_count: 12479,
          ranking: 1,
          ranking_at: "2026-05-01",
        },
        {
          slug: "packers",
          name: "Packers",
          sport: "football",
          card_count: 1,
          ranking: 0,
          ranking_at: null,
        },
        {
          slug: "packers",
          name: "Packers",
          sport: "non-sport",
          card_count: 2,
          ranking: 5,
          ranking_at: null,
        },
      ],
      tracked_clans: 18,
      total_current_cards: 12482,
      number_one_rankings: 7,
      sports: ["baseball", "basketball", "football", "hockey"],
    });
    mockListTcdbClanRankings.mockResolvedValue({
      data: [],
      meta: {
        page: 3,
        pageSize: 20,
        total: 0,
        totalPages: 1,
        q: "cream",
        sport: "football",
        trend: "up",
      },
    });
  });

  it("renders the collection scoreboard and forwards all ranking filters", async () => {
    render(
      await renderTcdbClanRankingsPage(
        Promise.resolve({
          page: "3",
          pageSize: "20",
          q: "cream",
          sport: "FOOTBALL",
          trend: "up",
        }),
      ),
    );

    expect(
      screen.getByText(
        "See which teams I write about most and where my collections rank on TCDb.",
      ),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("button", { name: /Bucks.*3 mentions/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/3 mentions across 2 published Chronicles/),
    ).toBeInTheDocument();
    expect(screen.getByText(/12,479 cards · TCDb #1/)).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Search 18 clans")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Bucks" })).toHaveAttribute(
      "href",
      "/cardattack/clans/bucks",
    );
    fireEvent.click(screen.getByRole("button", { name: /Packers.*1 mention/ }));
    expect(
      screen.getByText(/Football · 1 card · Unranked/),
    ).toBeInTheDocument();
    const scoreboard = screen.getByRole("region", {
      name: "Clan collection scoreboard",
    });
    expect(within(scoreboard).getByText("18")).toBeInTheDocument();
    expect(within(scoreboard).getByText("12,482")).toBeInTheDocument();
    expect(within(scoreboard).getByText("7")).toBeInTheDocument();
    expect(within(scoreboard).getByText("4")).toBeInTheDocument();

    expect(mockListTcdbClanRankings).toHaveBeenCalledWith({
      page: 3,
      pageSize: 20,
      q: "cream",
      sport: "football",
      trend: "up",
    });
    expect(mockGetTcdbClanCollectionScoreboard).toHaveBeenCalledTimes(1);
  });
});

test("clamps a stale server page while retaining the requested sort", async () => {
  mockGetTcdbClanCollectionScoreboard.mockResolvedValue({
    measurements: [],
    tracked_clans: 1,
    total_current_cards: 2,
    number_one_rankings: 0,
    sports: [],
  });
  mockListTcdbClanRankings.mockReset();
  mockListTcdbClanRankings
    .mockResolvedValueOnce({
      data: [],
      meta: { page: 99, pageSize: 20, total: 30, totalPages: 2 },
    })
    .mockResolvedValueOnce({
      data: [],
      meta: { page: 2, pageSize: 20, total: 30, totalPages: 2 },
    });
  await renderTcdbClanRankingsPage(
    Promise.resolve({ page: "99", pageSize: "20", sort: "name" }),
  );
  expect(mockListTcdbClanRankings).toHaveBeenLastCalledWith(
    expect.objectContaining({ page: 2, sort: "name" }),
  );
});
