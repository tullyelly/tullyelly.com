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
      sportTotals: [
        {
          sport: "basketball",
          cards: 12479,
          teams: 15,
          leader: { slug: "bucks", name: "Bucks", rank: 1, tied: 1 },
        },
        { sport: "baseball", cards: 1, teams: 1, leader: null },
        { sport: "football", cards: 1, teams: 1, leader: null },
        { sport: "hockey", cards: 1, teams: 1, leader: null },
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
        "Explore my team collections by sport and see where each one ranks on TCDb.",
      ),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("button", { name: /Basketball.*12,479/ }),
    ).toBeInTheDocument();
    expect(screen.getByText(/tied with 1 other/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Bucks" })).toHaveAttribute(
      "href",
      "/cardattack/clans/bucks",
    );
    fireEvent.click(screen.getByRole("button", { name: /Hockey 1 card/ }));
    expect(screen.getByText("Rank unavailable")).toBeInTheDocument();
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
