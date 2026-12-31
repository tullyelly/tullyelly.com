import { expectPageShare } from "../tests/utils/expectPageShare";
import { render, screen } from "@testing-library/react";
import { TagMetadataProvider } from "@/components/tags/TagLink";

const listHomiesMock = jest.fn(
  async () => [] as Array<Record<string, unknown>>,
);
const listClansMock = jest.fn(async () => [] as Array<Record<string, unknown>>);
const listTagsMock = jest.fn(async () => [] as Array<Record<string, unknown>>);

jest.mock("@/lib/tcdb-trade-partners-db", () => ({
  listTcdbTradePartnersFromDb: jest.fn(async () => [
    {
      id: 1,
      tcdbUsername: "collector",
      name: "Pat",
      cityState: "London",
      country: "UK",
      tradeCount: 2,
      cardsSent: 3,
      cardsReceived: 4,
      totalCardsExchanged: 7,
      latestTradeDate: "2026-02-01",
      hallOfFameCount: 1,
    },
  ]),
  getTcdbTradePartnerFromDb: jest.fn(async () => ({
    id: 1,
    tcdbUsername: "collector",
    tradeCount: 1,
    cardsSent: 2,
    cardsReceived: 3,
    totalCardsExchanged: 5,
    hallOfFameCount: 0,
  })),
  listTcdbTradesForPartnerFromDb: jest.fn(async () => [
    {
      tradeId: "123",
      tradePartnerId: 1,
      partner: "collector",
      startDate: "2026-01-01",
      sectionCount: 1,
      status: "Completed",
      sent: 2,
      received: 3,
      total: 5,
    },
  ]),
  listHomiesForTradePartnerFromDb: (..._args: unknown[]) => listHomiesMock(),
  listClansForTradePartnerFromDb: (..._args: unknown[]) => listClansMock(),
  listTagsForTradePartnerFromDb: (..._args: unknown[]) => listTagsMock(),
  listContentTagsForTradePartnerFromDb: jest.fn(async () => []),
  listSetCollectorImpactForTradePartnerFromDb: jest.fn(async () => []),
}));
jest.mock("@/lib/tcdb-trade-partner-content", () => ({
  getRelatedTradePartnerChronicles: () => [],
}));
jest.mock("@/lib/tcdb-trades", () => ({
  getTcdbProfileUrl: (username: string) =>
    `https://www.tcdb.com/Profile.cfm/${username}`,
}));

import PartnerDetailPage from "@/app/cardattack/tcdb-trade-partners/[id]/page";
import PartnerListPage from "@/app/cardattack/tcdb-trade-partners/page";

describe("TCDb trade partner pages", () => {
  beforeEach(() => {
    listHomiesMock.mockResolvedValue([]);
    listClansMock.mockResolvedValue([]);
    listTagsMock.mockResolvedValue([]);
  });

  it("renders partner summary metrics on the list", async () => {
    render(await PartnerListPage());
    expect(
      screen.getAllByRole("link", { name: "collector" })[0],
    ).toHaveAttribute("href", "/cardattack/tcdb-trade-partners/1");
    expect(screen.getAllByText("Pat")).not.toHaveLength(0);
    expect(screen.getAllByText("London; UK")).not.toHaveLength(0);
  });

  it("renders detail without empty optional relationship sections", async () => {
    render(await PartnerDetailPage({ params: Promise.resolve({ id: "1" }) }));
    expectPageShare("/cardattack/tcdb-trade-partners/1");
    expect(
      screen.getByRole("heading", { name: "collector" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", {
        name: "View collector on TCDb (external site)",
      }),
    ).toHaveAttribute("href", "https://www.tcdb.com/Profile.cfm/collector");
    expect(screen.getByRole("link", { name: "Trade 123" })).toHaveAttribute(
      "href",
      "/cardattack/tcdb-trades/123",
    );
    expect(
      screen.queryByRole("heading", { name: "Interests" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Related Chronicles" }),
    ).not.toBeInTheDocument();
  });

  it("omits empty relationship groups inside a populated interests section", async () => {
    listHomiesMock.mockResolvedValue([
      { id: 7, name: "Masta Killa", tagSlug: "masta-killa" },
    ]);

    render(await PartnerDetailPage({ params: Promise.resolve({ id: "1" }) }));

    expect(screen.getByRole("heading", { name: "Interests" })).toBeVisible();
    expect(screen.getByRole("heading", { name: "Homies" })).toBeVisible();
    expect(screen.queryByRole("heading", { name: "Clans" })).toBeNull();
    expect(screen.queryByRole("heading", { name: "Tags" })).toBeNull();
  });

  it("renders clan interests from the canonical clan slug", async () => {
    listClansMock.mockResolvedValue([
      { id: 17, name: "Portland Trail Blazers", slug: "blazers" },
    ]);
    render(
      <TagMetadataProvider
        metadata={{
          blazers: {
            href: "/stored-clan-route",
            hrefKind: "custom",
            isClickable: true,
          },
        }}
      >
        {await PartnerDetailPage({ params: Promise.resolve({ id: "1" }) })}
      </TagMetadataProvider>,
    );
    expect(
      screen.getByRole("link", { name: "Portland Trail Blazers" }),
    ).toHaveAttribute("href", "/stored-clan-route");
  });
});

it("previews the alphabetical leader on a tie and distinguishes cards from trades", async () => {
  const { listTcdbTradePartnersFromDb } =
    await import("@/lib/tcdb-trade-partners-db");
  const [partner] = await listTcdbTradePartnersFromDb();
  jest
    .mocked(listTcdbTradePartnersFromDb)
    .mockResolvedValueOnce([
      partner,
      { ...partner, id: 2, tcdbUsername: "alpha", latestTradeDate: undefined },
    ]);
  render(await PartnerListPage());
  expect(
    screen.getByRole("link", { name: "Open alpha history" }),
  ).toHaveAttribute("href", "/cardattack/tcdb-trade-partners/2");
  expect(screen.getByText("Latest trade unavailable")).toBeVisible();
  expect(screen.getByText("2 trades · 3 sent · 4 received")).toBeVisible();
});
