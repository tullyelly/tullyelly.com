import { listChroniclePersonTagCounts } from "@/lib/chronicle-person-tags";
jest.mock("@/components/identity/CollectionRelationships", () => ({
  __esModule: true,
  default: ({ slug }: { slug: string }) => (
    <div data-testid="collection-relationships">{slug}</div>
  ),
}));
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
import { render, screen } from "@testing-library/react";

const mockListNumberOneTcdbHomieRankings = jest.fn();
const mockListRecentTcdbHomieFallers = jest.fn();
const mockListRecentTcdbHomieRisers = jest.fn();
const mockListTopTcdbHomieRankings = jest.fn();
const mockListTcdbRankings = jest.fn();
const mockListHomieDirectory = jest.fn();
const mockGetHomieTcdbRankingByRouteKey = jest.fn();
const mockListHomieTcdbSnapshotHistory = jest.fn();
const mockGetStoredTagMetadataForHrefKind = jest.fn();
const mockListChronicleTagDisplayNames = jest.fn();
const mockGetTaggedPosts = jest.fn();
const mockListNumberOneTcdbClanRankings = jest.fn();
const mockListRecentTcdbClanFallers = jest.fn();
const mockListRecentTcdbClanRisers = jest.fn();
const mockListTopTcdbClanRankings = jest.fn();
const mockGetTcdbClanRankingsBySlug = jest.fn();
const mockListClanTcdbSnapshotHistory = jest.fn();
const mockListIdentityGroups = jest.fn();
const mockListIdentityDescendants = jest.fn();
const mockListGroupMembers = jest.fn();

jest.mock("server-only", () => ({}));
jest.mock("next/cache", () => ({
  unstable_cache: (fn: () => unknown) => fn,
}));
jest.mock("next/navigation", () => ({
  redirect: (href: string) => {
    throw new Error(`redirect:${href}`);
  },
  notFound: () => {
    throw new Error("not found");
  },
  usePathname: () => "/cardattack/homies",
  useRouter: () => ({
    replace: jest.fn(),
  }),
  useSearchParams: () => new URLSearchParams(),
}));
jest.mock("@/lib/authz", () => ({
  canCurrentUser: jest.fn().mockResolvedValue(false),
}));
jest.mock("@/app/cardattack/homies/_lib/getCurrentDate", () => ({
  getCurrentDateIso: jest.fn().mockResolvedValue("2026-05-01"),
}));
jest.mock("@/lib/data/tcdb", () => ({
  getHomieTcdbRankingByRouteKey: (...args: unknown[]) =>
    mockGetHomieTcdbRankingByRouteKey(...args),
  listHomieTcdbSnapshotHistory: (...args: unknown[]) =>
    mockListHomieTcdbSnapshotHistory(...args),
  listTcdbRankings: (...args: unknown[]) => mockListTcdbRankings(...args),
  listNumberOneTcdbHomieRankings: (...args: unknown[]) =>
    mockListNumberOneTcdbHomieRankings(...args),
  listRecentTcdbHomieFallers: (...args: unknown[]) =>
    mockListRecentTcdbHomieFallers(...args),
  listRecentTcdbHomieRisers: (...args: unknown[]) =>
    mockListRecentTcdbHomieRisers(...args),
  listTopTcdbHomieRankings: (...args: unknown[]) =>
    mockListTopTcdbHomieRankings(...args),
}));
jest.mock("@/lib/data/homies", () => ({
  listHomieDirectory: (...args: unknown[]) => mockListHomieDirectory(...args),
}));
jest.mock("@/lib/tags-server", () => ({
  getStoredTagMetadataForHrefKind: (...args: unknown[]) =>
    mockGetStoredTagMetadataForHrefKind(...args),
}));
jest.mock("@/lib/identity-server", () => ({
  getIdentityHref: jest.fn((_identity, _context) => null),
  listIdentityAncestorGroups: (...args: unknown[]) =>
    mockListIdentityGroups(...args),
  listIdentityGroups: (...args: unknown[]) => mockListIdentityGroups(...args),
  listIdentityDescendants: (...args: unknown[]) =>
    mockListIdentityDescendants(...args),
  listGroupMembers: (...args: unknown[]) => mockListGroupMembers(...args),
}));
jest.mock("@/lib/chronicle-person-tags", () => ({
  listChronicleTagDisplayNames: (...args: unknown[]) =>
    mockListChronicleTagDisplayNames(...args),
  listChroniclePersonTagCounts: jest.fn().mockReturnValue([]),
}));
jest.mock("@/lib/blog", () => ({
  getTaggedPosts: (...args: unknown[]) => mockGetTaggedPosts(...args),
  getTaggedPostsForTags: (...args: unknown[]) => mockGetTaggedPosts(...args),
}));
jest.mock("@/components/tcdb/HomieCardCountSparkline", () => ({
  __esModule: true,
  default: ({ snapshots }: { snapshots: unknown[] }) => (
    <div
      data-testid="homie-card-count-sparkline"
      data-snapshots={String(snapshots.length)}
    />
  ),
}));
jest.mock("@/components/tcdb/ClanCardCountSparkline", () => ({
  __esModule: true,
  default: ({ snapshots }: { snapshots: unknown[] }) => (
    <div
      data-testid="clan-card-count-sparkline"
      data-snapshots={String(snapshots.length)}
      data-sport={String(
        (snapshots[0] as { sport?: string } | undefined)?.sport ?? "",
      )}
    />
  ),
}));
jest.mock("@/lib/data/tcdb-clans", () => ({
  formatClanSportLabel: (sport: string) =>
    sport
      .split("-")
      .filter(Boolean)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(" "),
  getTcdbClanRankingsBySlug: (...args: unknown[]) =>
    mockGetTcdbClanRankingsBySlug(...args),
  listClanTcdbSnapshotHistory: (...args: unknown[]) =>
    mockListClanTcdbSnapshotHistory(...args),
  listNumberOneTcdbClanRankings: (...args: unknown[]) =>
    mockListNumberOneTcdbClanRankings(...args),
  listRecentTcdbClanFallers: (...args: unknown[]) =>
    mockListRecentTcdbClanFallers(...args),
  listRecentTcdbClanRisers: (...args: unknown[]) =>
    mockListRecentTcdbClanRisers(...args),
  listTopTcdbClanRankings: (...args: unknown[]) =>
    mockListTopTcdbClanRankings(...args),
}));

import HomiesPage from "@/app/cardattack/homies/page";
import HomieDetailPage from "@/app/cardattack/homies/[tagSlugOrId]/page";
import ClanDetailPage from "@/app/cardattack/clans/[slug]/page";
import TCDBRankingRowClient from "@/components/tcdb/TCDBRankingRowClient";

const homieRanking = {
  homie_id: 34,
  tag_slug: "freak",
  route_slug: "freak",
  name: "Giannis Antetokounmpo",
  card_count: 500,
  ranking: 1,
  ranking_at: "2026-05-01",
  difference: 5,
  rank_delta: 1,
  diff_delta: 2,
  trend_rank: "up",
  trend_overall: "up",
  diff_sign_changed: false,
};

const clanRanking = {
  clan_id: 12,
  name: "Milwaukee Bucks",
  slug: "milwaukee-bucks",
  sport: "basketball",
  card_count: 400,
  ranking: 1,
  ranking_at: "2026-05-01",
  difference: 10,
  rank_delta: 2,
  diff_delta: 4,
  trend_rank: "up",
  trend_overall: "up",
  diff_sign_changed: false,
};

describe("TCDB rankings pages", () => {
  beforeEach(() => {
    mockTagAliases.mockResolvedValue(new Map());
    mockListNumberOneTcdbHomieRankings.mockReset();
    mockListRecentTcdbHomieFallers.mockReset();
    mockListRecentTcdbHomieRisers.mockReset();
    mockListTopTcdbHomieRankings.mockReset();
    mockListTcdbRankings.mockReset();
    mockListHomieDirectory.mockReset();
    mockGetHomieTcdbRankingByRouteKey.mockReset();
    mockListHomieTcdbSnapshotHistory.mockReset();
    mockListHomieTcdbSnapshotHistory.mockResolvedValue([
      {
        homie_id: 34,
        card_count: 450,
        ranking: 2,
        ranking_at: "2026-04-01",
        difference: 4,
      },
      {
        homie_id: 34,
        card_count: 500,
        ranking: 1,
        ranking_at: "2026-05-01",
        difference: 5,
      },
    ]);
    mockGetStoredTagMetadataForHrefKind.mockReset();
    mockGetStoredTagMetadataForHrefKind.mockResolvedValue(null);
    mockListChronicleTagDisplayNames.mockReset();
    mockListChronicleTagDisplayNames.mockReturnValue([]);
    mockGetTaggedPosts.mockReset();
    mockGetTaggedPosts.mockReturnValue([]);
    mockListNumberOneTcdbClanRankings.mockReset();
    mockListRecentTcdbClanFallers.mockReset();
    mockListRecentTcdbClanRisers.mockReset();
    mockListTopTcdbClanRankings.mockReset();
    mockGetTcdbClanRankingsBySlug.mockReset();
    mockListClanTcdbSnapshotHistory.mockReset();
    mockListClanTcdbSnapshotHistory.mockResolvedValue([
      {
        clan_id: 12,
        sport: "basketball",
        card_count: 120,
        ranking: 2,
        ranking_at: "2026-04-01",
        difference: 6,
      },
      {
        clan_id: 12,
        sport: "basketball",
        card_count: 136,
        ranking: 1,
        ranking_at: "2026-05-01",
        difference: 8,
      },
      {
        clan_id: 12,
        sport: "football",
        card_count: 575,
        ranking: 2,
        ranking_at: "2026-04-01",
        difference: 70,
      },
      {
        clan_id: 12,
        sport: "football",
        card_count: 600,
        ranking: 1,
        ranking_at: "2026-05-01",
        difference: 75,
      },
    ]);
    mockListIdentityGroups.mockReset().mockResolvedValue([]);
    mockListIdentityDescendants.mockReset().mockResolvedValue([]);
    mockListGroupMembers.mockReset().mockResolvedValue([]);
  });

  it("renders the homies list page and preferred detail links", async () => {
    mockListHomieDirectory.mockResolvedValue([
      {
        id: 34,
        name: homieRanking.name,
        tag_slug: "freak",
        drafted: 2021,
        updated_at: null,
        route_slug: "freak",
        card_count: 500,
        ranking: 1,
        ranking_at: "2026-05-01",
        difference: 5,
        rank_delta: 1,
        diff_delta: 2,
        trend_rank: "up",
        trend_overall: "up",
        diff_sign_changed: false,
      },
    ]);

    jest
      .mocked(listChroniclePersonTagCounts)
      .mockReturnValueOnce([{ tag: "freak", count: 12, chronicleCount: 7 }]);
    render(
      await HomiesPage({
        searchParams: Promise.resolve(undefined),
      }),
    );

    expect(screen.getByText("Chronicle mentions")).toBeInTheDocument();
    expect(screen.queryByText("Homie mentions")).toBeNull();
    expect(screen.getByText(/500 cards · TCDb #1/)).toBeInTheDocument();
    expect(
      screen.getByText("12 mentions across 7 published Chronicles"),
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Homies" })).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Overview" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Clans" }),
    ).not.toBeInTheDocument();
    for (const link of screen.getAllByTestId("ranking-detail-trigger")) {
      expect(link).toHaveAttribute("href", "/cardattack/homies/freak");
    }
  });

  it("renders homie detail as a page", async () => {
    mockGetHomieTcdbRankingByRouteKey.mockResolvedValue(homieRanking);

    render(
      await HomieDetailPage({
        params: Promise.resolve({ tagSlugOrId: "freak" }),
      }),
    );

    expect(
      screen.getByRole("heading", { name: "Giannis Antetokounmpo" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Jersey 34")).toBeInTheDocument();
    expect(screen.queryByText("Homie 34")).not.toBeInTheDocument();
    expect(screen.queryByText("Jersey / Homie ID")).not.toBeInTheDocument();
    expect(screen.queryByText("Rank Delta")).not.toBeInTheDocument();
    expect(screen.queryByText("Difference Delta")).not.toBeInTheDocument();
    expect(screen.queryByText("Diff Sign Changed")).not.toBeInTheDocument();
    expect(screen.getByText("Rank Trend")).toBeInTheDocument();
    expect(screen.queryByText("Current Rank")).not.toBeInTheDocument();
    const tcdbRankText = screen
      .getAllByText("TCDb")
      .find((node) => node.parentElement?.textContent === "TCDb RANK");
    const summaryGrid = tcdbRankText?.closest("dl");
    expect(summaryGrid).toHaveClass("xl:grid-cols-6");
    const summaryCard = summaryGrid?.closest("section");
    expect(summaryGrid).not.toContainElement(
      screen.getByTestId("homie-card-count-sparkline"),
    );
    expect(summaryCard).toContainElement(
      screen.getByTestId("homie-card-count-sparkline"),
    );
    expect(summaryCard).toHaveTextContent("TCDb CARD HISTORY");
    expect(screen.getByTestId("homie-card-count-sparkline")).toHaveAttribute(
      "data-snapshots",
      "2",
    );
    expect(
      screen.getByRole("link", { name: "Back to homies" }),
    ).toHaveAttribute("href", "/cardattack/homies");
    expect(
      screen.queryByRole("link", { name: "Homie rankings" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(mockGetHomieTcdbRankingByRouteKey).toHaveBeenCalledWith("freak");
    expect(mockListHomieTcdbSnapshotHistory).toHaveBeenCalledWith(34);
  });

  it("renders Chronicle display names for homie tag metadata", async () => {
    mockGetHomieTcdbRankingByRouteKey.mockResolvedValue(homieRanking);
    mockGetStoredTagMetadataForHrefKind.mockResolvedValue({
      slug: "freak",
      displayName: "Giannis Antetokounmpo",
      href: "/cardattack/homies/freak",
      hrefKind: "homie",
      isClickable: true,
      meta: {},
    });
    mockListChronicleTagDisplayNames.mockReturnValue([
      { displayName: "giannis", count: 2, chronicleCount: 2 },
      { displayName: "the greek freak", count: 1, chronicleCount: 1 },
    ]);
    mockGetTaggedPosts.mockReturnValue([
      {
        slug: "ultralight-beam",
        title: "Ultralight Beam",
        summary: "A chronicle with a Giannis sidebar.",
        date: "2026-07-06",
        url: "/shaolin/ultralight-beam",
        tags: ["freak"],
      },
    ]);

    render(
      await HomieDetailPage({
        params: Promise.resolve({ tagSlugOrId: "freak" }),
      }),
    );

    expect(
      screen.getByText("chronicle display names for giannis antetokounmpo"),
    ).toBeInTheDocument();
    expect(screen.queryByText("Chronicle names")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("heading", {
        name: "Display names for Giannis Antetokounmpo",
      }),
    ).not.toBeInTheDocument();
    const chronicleNamesSection = screen
      .getByText("chronicle display names for giannis antetokounmpo")
      .closest("section");
    const chronicleNamesItems = chronicleNamesSection?.querySelectorAll("li");
    expect(chronicleNamesItems?.[0]).toHaveTextContent("Default tag");
    expect(chronicleNamesItems?.[0]).toHaveTextContent("#freak");
    expect(chronicleNamesItems?.[0]).toHaveTextContent("Total uses");
    expect(chronicleNamesItems?.[0]).toHaveTextContent("3 mentions");
    expect(chronicleNamesItems?.[1]).toHaveTextContent("giannis");
    expect(screen.getByText("giannis")).toBeInTheDocument();
    expect(screen.getByText("the greek freak")).toBeInTheDocument();
    expect(
      screen.getByText("2 mentions across 2 chronicles"),
    ).toBeInTheDocument();
    expect(screen.getByText("Default tag")).toBeInTheDocument();
    expect(screen.getByText("#freak")).toBeInTheDocument();
    expect(screen.getByText("Total uses")).toBeInTheDocument();
    expect(screen.getByText("3 mentions")).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Chronicle tag" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "recent chronicles for freak" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Ultralight Beam" }),
    ).toHaveAttribute("href", "/shaolin/ultralight-beam");
    expect(
      screen.getByText("A chronicle with a Giannis sidebar."),
    ).toBeInTheDocument();
    expect(mockGetStoredTagMetadataForHrefKind).toHaveBeenCalledWith({
      slug: "freak",
      href: "/cardattack/homies/freak",
      hrefKind: "homie",
    });
    expect(mockListChronicleTagDisplayNames).toHaveBeenCalledWith(
      "freak",
      new Map(),
    );
    expect(mockGetTaggedPosts).toHaveBeenCalledWith(["freak"]);
  });

  it("does not render Chronicle display names for non-homie tag metadata", async () => {
    mockGetHomieTcdbRankingByRouteKey.mockResolvedValue(homieRanking);
    mockGetStoredTagMetadataForHrefKind.mockResolvedValue({
      slug: "freak",
      displayName: "freak",
      href: "/shaolin/tags/freak",
      hrefKind: "tag",
      isClickable: true,
      meta: {},
    });

    render(
      await HomieDetailPage({
        params: Promise.resolve({ tagSlugOrId: "freak" }),
      }),
    );

    expect(screen.queryByText("Chronicle names")).not.toBeInTheDocument();
    expect(mockListChronicleTagDisplayNames).not.toHaveBeenCalled();
    expect(mockGetTaggedPosts).not.toHaveBeenCalled();
  });

  it("inherits Chronicles and ancestor memberships from affiliated clans", async () => {
    mockGetHomieTcdbRankingByRouteKey.mockResolvedValue(homieRanking);
    mockGetStoredTagMetadataForHrefKind.mockResolvedValue({
      slug: "freak",
      displayName: "Giannis Antetokounmpo",
      href: "/cardattack/homies/freak",
      hrefKind: "homie",
      isClickable: true,
      meta: {},
    });
    mockListIdentityGroups.mockResolvedValue([
      {
        id: 20,
        slug: "bucks-n-six",
        displayName: "Milwaukee Bucks",
        href: "/cardattack/clans/milwaukee-bucks",
        metadata: { kind: "group", contexts: {} },
        meta: {},
      },
      {
        id: 21,
        slug: "wisconsin-clans",
        displayName: "Wisconsin Clans",
        href: "/cardattack/clans/wisconsin-clans",
        metadata: { kind: "group", contexts: {} },
        meta: {},
      },
    ]);
    mockGetTaggedPosts.mockReturnValue([
      {
        slug: "wu-tang-clans",
        title: "wu-tang clans",
        summary: "A Chronicle tagged to an affiliated clan.",
        date: "2026-07-06",
        url: "/shaolin/wu-tang-clans",
        tags: ["bucks-n-six"],
      },
    ]);

    render(
      await HomieDetailPage({
        params: Promise.resolve({ tagSlugOrId: "freak" }),
      }),
    );

    expect(mockListIdentityGroups).toHaveBeenCalledWith("freak");
    expect(mockGetTaggedPosts).toHaveBeenCalledWith([
      "freak",
      "bucks-n-six",
      "wisconsin-clans",
    ]);
    expect(screen.getByText("Milwaukee Bucks")).toBeVisible();
    expect(screen.getByText("Wisconsin Clans")).toBeVisible();
    expect(screen.getByRole("link", { name: "wu-tang clans" })).toHaveAttribute(
      "href",
      "/shaolin/wu-tang-clans",
    );
    expect(screen.getByText(/or an affiliated clan/)).toBeVisible();
  });

  it("renders homie detail with numeric fallback when no tag slug exists", async () => {
    mockGetHomieTcdbRankingByRouteKey.mockResolvedValue({
      ...homieRanking,
      tag_slug: null,
      route_slug: "34",
    });

    render(
      await HomieDetailPage({
        params: Promise.resolve({ tagSlugOrId: "34" }),
      }),
    );

    expect(
      screen.getByRole("heading", { name: "Giannis Antetokounmpo" }),
    ).toBeInTheDocument();
    expect(mockGetHomieTcdbRankingByRouteKey).toHaveBeenCalledWith("34");
  });

  it("renders Chronicle display names for numeric homie routes matched by href", async () => {
    mockGetHomieTcdbRankingByRouteKey.mockResolvedValue({
      ...homieRanking,
      tag_slug: null,
      route_slug: "34",
    });
    mockGetStoredTagMetadataForHrefKind.mockResolvedValue({
      slug: "freak",
      displayName: "Giannis Antetokounmpo",
      href: "/cardattack/homies/34",
      hrefKind: "homie",
      isClickable: true,
      meta: {},
    });
    mockListChronicleTagDisplayNames.mockReturnValue([
      { displayName: "giannis", count: 1, chronicleCount: 1 },
    ]);

    render(
      await HomieDetailPage({
        params: Promise.resolve({ tagSlugOrId: "34" }),
      }),
    );

    expect(
      screen.getByText("chronicle display names for giannis antetokounmpo"),
    ).toBeInTheDocument();
    expect(screen.getByText("Default tag")).toBeInTheDocument();
    expect(screen.getByText("#freak")).toBeInTheDocument();
    expect(screen.getByText("Total uses")).toBeInTheDocument();
    expect(screen.getByText("1 mention")).toBeInTheDocument();
    expect(mockGetStoredTagMetadataForHrefKind).toHaveBeenCalledWith({
      slug: null,
      href: "/cardattack/homies/34",
      hrefKind: "homie",
    });
    expect(mockListChronicleTagDisplayNames).toHaveBeenCalledWith(
      "freak",
      new Map(),
    );
    expect(mockGetTaggedPosts).toHaveBeenCalledWith(["freak"]);
  });

  it("renders clan detail as a page", async () => {
    mockGetStoredTagMetadataForHrefKind.mockResolvedValue({
      slug: "milwaukee-bucks",
      displayName: "Milwaukee Bucks",
      href: "/cardattack/clans/milwaukee-bucks",
      hrefKind: "clan",
      isClickable: true,
      meta: {},
    });
    mockListChronicleTagDisplayNames.mockReturnValue([
      { displayName: "bucks", count: 2, chronicleCount: 2 },
      { displayName: "milwaukee-bucks", count: 1, chronicleCount: 1 },
    ]);
    mockGetTaggedPosts.mockReturnValue([
      {
        slug: "wu-tang-clans",
        title: "wu-tang clans",
        summary: "A Chronicle with a Bucks clan tag.",
        date: "2026-07-06",
        url: "/shaolin/wu-tang-clans",
        tags: ["milwaukee-bucks"],
      },
    ]);
    mockGetTcdbClanRankingsBySlug.mockResolvedValue([
      clanRanking,
      { ...clanRanking, sport: "football", card_count: 250 },
    ]);

    render(
      await ClanDetailPage({
        params: Promise.resolve({ slug: "milwaukee-bucks" }),
      }),
    );

    expect(
      screen.getByRole("heading", { name: "Milwaukee Bucks" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Basketball" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Football" }),
    ).toBeInTheDocument();
    expect(screen.queryByText("Sport")).not.toBeInTheDocument();
    expect(screen.queryByText("Slug")).not.toBeInTheDocument();
    expect(screen.queryByText("Rank Delta")).not.toBeInTheDocument();
    expect(screen.queryByText("Difference Delta")).not.toBeInTheDocument();
    expect(screen.queryByText("Diff Sign Changed")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to clans" })).toHaveAttribute(
      "href",
      "/cardattack/clans",
    );
    const [basketballChart, footballChart] = screen.getAllByTestId(
      "clan-card-count-sparkline",
    );
    const basketballSection = screen
      .getByRole("heading", { name: "Basketball" })
      .closest("section");
    const footballSection = screen
      .getByRole("heading", { name: "Football" })
      .closest("section");
    expect(basketballSection?.querySelector("dl")).toHaveClass(
      "xl:grid-cols-6",
    );
    expect(footballSection?.querySelector("dl")).toHaveClass("xl:grid-cols-6");
    expect(basketballSection).toHaveTextContent("TCDb CARD HISTORY");
    expect(basketballSection).toHaveTextContent("Rank Trend");
    expect(basketballSection).toContainElement(basketballChart);
    expect(basketballChart).toHaveAttribute("data-sport", "basketball");
    expect(basketballChart).toHaveAttribute("data-snapshots", "2");
    expect(footballSection).toContainElement(footballChart);
    expect(footballSection).toHaveTextContent("TCDb CARD HISTORY");
    expect(footballChart).toHaveAttribute("data-sport", "football");
    expect(footballChart).toHaveAttribute("data-snapshots", "2");
    expect(
      screen.getByText("chronicle display names for milwaukee bucks"),
    ).toBeInTheDocument();
    expect(screen.getByText("Default tag")).toBeInTheDocument();
    expect(screen.getByText("#milwaukee-bucks")).toBeInTheDocument();
    expect(screen.getByText("Total uses")).toBeInTheDocument();
    expect(screen.getByText("3 mentions")).toBeInTheDocument();
    expect(screen.getByText("bucks")).toBeInTheDocument();
    expect(
      screen.getByText("2 mentions across 2 chronicles"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        name: "recent chronicles for milwaukee-bucks",
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "wu-tang clans" })).toHaveAttribute(
      "href",
      "/shaolin/wu-tang-clans",
    );
    expect(
      screen.queryByRole("link", { name: "Clan rankings" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(mockGetStoredTagMetadataForHrefKind).toHaveBeenCalledWith({
      slug: "milwaukee-bucks",
      href: "/cardattack/clans/milwaukee-bucks",
      hrefKind: "clan",
    });
    expect(mockListChronicleTagDisplayNames).toHaveBeenCalledWith(
      "milwaukee-bucks",
    );
    expect(mockGetTaggedPosts).toHaveBeenCalledWith(["milwaukee-bucks"]);
    expect(mockListClanTcdbSnapshotHistory).toHaveBeenCalledWith(12);
  });

  it("renders a clan's parent clan only when the linkage exists", async () => {
    mockGetStoredTagMetadataForHrefKind.mockResolvedValue({
      slug: "milwaukee-bucks",
      displayName: "Milwaukee Bucks",
      href: "/cardattack/clans/milwaukee-bucks",
      hrefKind: "clan",
      isClickable: true,
      meta: {},
    });
    mockGetTcdbClanRankingsBySlug.mockResolvedValue([clanRanking]);
    mockListIdentityGroups.mockResolvedValue([
      {
        id: 20,
        slug: "wisconsin-clans",
        displayName: "Wisconsin Clans",
        href: "/cardattack/clans/wisconsin-clans",
        metadata: { kind: "group", contexts: {} },
        meta: {},
      },
    ]);

    render(
      await ClanDetailPage({
        params: Promise.resolve({ slug: "milwaukee-bucks" }),
      }),
    );

    expect(screen.getByRole("heading", { name: "Member of" })).toBeVisible();
    expect(screen.getByText("Wisconsin Clans")).toBeVisible();
    expect(mockListIdentityGroups).toHaveBeenCalledWith("milwaukee-bucks");
  });

  it("inherits Homie Chronicles on the Clan detail page", async () => {
    mockGetStoredTagMetadataForHrefKind.mockResolvedValue({
      slug: "milwaukee-bucks",
      displayName: "Milwaukee Bucks",
      href: "/cardattack/clans/milwaukee-bucks",
      hrefKind: "clan",
      isClickable: true,
      meta: {},
    });
    mockGetTcdbClanRankingsBySlug.mockResolvedValue([clanRanking]);
    mockListIdentityDescendants.mockResolvedValue([
      {
        id: 34,
        slug: "freak",
        displayName: "Giannis Antetokounmpo",
        href: "/cardattack/homies/freak",
        metadata: { kind: "person", contexts: {} },
        meta: {},
      },
    ]);
    mockGetTaggedPosts.mockReturnValue([
      {
        slug: "ultralight-beam",
        title: "Ultralight Beam",
        summary: "A Chronicle tagged to a clan member.",
        date: "2026-07-06",
        url: "/shaolin/ultralight-beam",
        tags: ["freak"],
      },
    ]);

    render(
      await ClanDetailPage({
        params: Promise.resolve({ slug: "milwaukee-bucks" }),
      }),
    );

    expect(mockListIdentityDescendants).toHaveBeenCalledWith("milwaukee-bucks");
    expect(mockGetTaggedPosts).toHaveBeenCalledWith([
      "milwaukee-bucks",
      "freak",
    ]);
    expect(
      screen.getByRole("link", { name: "Ultralight Beam" }),
    ).toHaveAttribute("href", "/shaolin/ultralight-beam");
    expect(screen.getByText(/or an affiliated member/)).toBeVisible();
  });

  it("renders TCDB ranking row links without dialog attributes", () => {
    render(
      <TCDBRankingRowClient
        href="/cardattack/homies/freak"
        name="Giannis Antetokounmpo"
      />,
    );

    const link = screen.getByTestId("ranking-detail-trigger");
    expect(link).toHaveAttribute("href", "/cardattack/homies/freak");
    expect(link).not.toHaveAttribute("aria-haspopup");
  });
});

test("actual historical homie route redirects only through an explicit same-person alias", async () => {
  mockTagAliases.mockResolvedValue(new Map([["lebron-james", "king-james"]]));
  mockGetHomieTcdbRankingByRouteKey.mockResolvedValue({
    ...homieRanking,
    tag_slug: "king-james",
    route_slug: "king-james",
  });
  await expect(
    HomieDetailPage({
      params: Promise.resolve({ tagSlugOrId: "lebron-james" }),
    }),
  ).rejects.toThrow("redirect:/cardattack/homies/king-james");
});

test("historical homie redirects preserve only safe directory return state", async () => {
  mockTagAliases.mockResolvedValue(new Map([["lebron-james", "king-james"]]));
  mockGetHomieTcdbRankingByRouteKey.mockResolvedValue({
    ...homieRanking,
    tag_slug: "king-james",
    route_slug: "king-james",
  });
  await expect(
    HomieDetailPage({
      params: Promise.resolve({ tagSlugOrId: "lebron-james" }),
      searchParams: Promise.resolve({
        returnTo: "/cardattack/homies?q=king&page=2&draft=private",
      }),
    }),
  ).rejects.toThrow(
    "redirect:/cardattack/homies/king-james?returnTo=%2Fcardattack%2Fhomies%3Fq%3Dking%26page%3D2",
  );
  await expect(
    HomieDetailPage({
      params: Promise.resolve({ tagSlugOrId: "lebron-james" }),
      searchParams: Promise.resolve({ returnTo: "https://evil.test" }),
    }),
  ).rejects.toThrow(
    "redirect:/cardattack/homies/king-james?returnTo=%2Fcardattack%2Fhomies",
  );
});
