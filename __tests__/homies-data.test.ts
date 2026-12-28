/** @jest-environment node */

const queryRowsMock = jest.fn();
const queryOneMock = jest.fn();

jest.mock("server-only", () => ({}));
jest.mock("@/lib/db/retry", () => ({
  withDbRetry: (fn: () => Promise<unknown>) => fn(),
}));
jest.mock("@/lib/db", () => ({
  queryOne: (...args: unknown[]) => queryOneMock(...args),
  queryRows: (...args: unknown[]) => queryRowsMock(...args),
}));

import {
  getTcdbClanCollectionScoreboard,
  getTcdbClanRankingsBySlug,
  listClanTcdbSnapshotHistory,
  listNumberOneTcdbClanRankings,
  listRecentTcdbClanFallers,
  listRecentTcdbClanRisers,
  listTcdbClanRankings,
} from "@/lib/data/tcdb-clans";
import {
  getHomieTcdbRankingByRouteKey,
  listHomieTcdbSnapshotHistory,
  listNumberOneTcdbHomieRankings,
} from "@/lib/data/tcdb";
import { listHomieDirectory } from "@/lib/data/homies";
import {
  getTcdbClanRankingHref,
  TCDB_CLAN_RANKINGS_PATH,
} from "@/lib/tcdb-clan-routes";

const clanRow = {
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

const homieRow = {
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

describe("homie directory read model", () => {
  beforeEach(() => queryRowsMock.mockReset());
  it("serializes database Date snapshots and retains genuinely missing dates", async () => {
    queryRowsMock.mockResolvedValueOnce([
      {
        id: 34,
        name: "Giannis Antetokounmpo",
        ranking_at: new Date(2026, 11, 6),
        updated_at: null,
      },
      { id: 35, name: "Unranked homie", ranking_at: null, updated_at: null },
    ]);
    const rows = await listHomieDirectory();
    expect(rows[0].ranking_at).toBe("2026-12-06");
    expect(rows[1].ranking_at).toBeNull();
  });

  it("starts from dojo.homie and left joins optional ranking data", async () => {
    queryRowsMock.mockResolvedValueOnce([]);

    await listHomieDirectory();

    const sql = String(queryRowsMock.mock.calls[0]?.[0]);
    expect(sql).toContain("FROM dojo.homie AS h");
    expect(sql).toContain("LEFT JOIN dojo.homie_tcdb_ranking_rt AS r");
    expect(sql).toContain("WHERE lower(btrim(h.name)) <> 'backfill'");
    expect(sql).toContain("NULLS LAST");
  });
});

describe("tcdb clan ranking data helpers", () => {
  beforeEach(() => {
    queryRowsMock.mockReset();
    queryOneMock.mockReset();
  });

  it("lists clan rankings with combined search, sport, and trend filters", async () => {
    queryRowsMock
      .mockResolvedValueOnce([clanRow])
      .mockResolvedValueOnce([{ c: "1" }]);

    await expect(
      listTcdbClanRankings({
        page: 2,
        pageSize: 20,
        q: "bucks",
        sport: "basketball",
        trend: "up",
      }),
    ).resolves.toEqual({
      data: [{ ...clanRow, ranking_at: "2026-05-01" }],
      meta: {
        page: 2,
        pageSize: 20,
        total: 1,
        totalPages: 1,
        q: "bucks",
        sport: "basketball",
        trend: "up",
      },
    });

    const [query, values] = queryRowsMock.mock.calls[0] as [string, unknown[]];
    expect(query).toContain("FROM dojo.clan_tcdb_ranking_rt");
    expect(query).toContain("JOIN dojo.clan AS c");
    expect(query).not.toContain("tag_slug");
    expect(query).toContain(
      "r.name ILIKE $1 OR r.slug ILIKE $1 OR r.sport ILIKE $1",
    );
    expect(query).toContain("r.sport = $2");
    expect(query).toContain("r.trend_overall = $3");
    expect(query).toContain("ORDER BY r.card_count DESC, r.ranking ASC");
    expect(values).toEqual(["%bucks%", "basketball", "up", 20, 20]);

    const [countQuery, countValues] = queryRowsMock.mock.calls[1] as [
      string,
      unknown[],
    ];
    expect(countQuery).toContain(
      "r.name ILIKE $1 OR r.slug ILIKE $1 OR r.sport ILIKE $1",
    );
    expect(countQuery).toContain("r.sport = $2");
    expect(countQuery).toContain("r.trend_overall = $3");
    expect(countValues).toEqual(["%bucks%", "basketball", "up"]);
  });

  it("returns normalized aggregate values for the collection scoreboard", async () => {
    queryRowsMock.mockResolvedValueOnce([
      {
        tracked_clans: "18",
        total_current_cards: "12482",
        number_one_rankings: "7",
        sports: ["baseball", "basketball", "football", "soccer"],
      },
    ]);

    await expect(getTcdbClanCollectionScoreboard()).resolves.toEqual({
      sportTotals: [],
      tracked_clans: 18,
      total_current_cards: 12482,
      number_one_rankings: 7,
      sports: ["baseball", "basketball", "football", "soccer"],
    });

    const query = String(queryRowsMock.mock.calls[0]?.[0]);
    expect(query).toContain("COUNT(DISTINCT r.clan_id)");
    expect(query).toContain("SUM(r.card_count)");
    expect(query).toContain("FILTER (WHERE r.ranking = 1)");
    expect(query).toContain("ARRAY_AGG(DISTINCT r.sport ORDER BY r.sport)");
  });

  it("counts one clan in two sports once and retains the small sport", async () => {
    queryRowsMock.mockResolvedValueOnce([
      {
        tracked_clans: "1",
        total_current_cards: "10001",
        number_one_rankings: "1",
        sports: ["basketball", "non-sport"],
        totals: [
          {
            sport: "basketball",
            teams: 1,
            leader: { name: "Bucks", slug: "bucks", rank: 1, tied: 1 },
            cards: 10000,
          },
          { sport: "non-sport", teams: 1, leader: null, cards: 1 },
        ],
      },
    ]);
    const result = await getTcdbClanCollectionScoreboard();
    expect(result.sportTotals[0].leader).toMatchObject({ rank: 1, tied: 1 });
    expect(result.sportTotals[1].leader).toBeNull();
    expect(queryRowsMock.mock.calls[0][0]).toContain(
      "ORDER BY sport, ranking, name, clan_id",
    );
    expect(result.tracked_clans).toBe(1);
    expect(result.sportTotals.map((t) => t.cards)).toEqual([10000, 1]);
    expect(result.sportTotals.reduce((sum, t) => sum + t.cards, 0)).toBe(
      result.total_current_cards,
    );
    expect(queryRowsMock.mock.calls[0][0]).toContain("GROUP BY sport");
  });
  it("returns safe scoreboard values when no clans exist", async () => {
    queryRowsMock.mockResolvedValueOnce([
      {
        tracked_clans: "0",
        total_current_cards: "0",
        number_one_rankings: "0",
        sports: [],
      },
    ]);

    await expect(getTcdbClanCollectionScoreboard()).resolves.toEqual({
      sportTotals: [],
      tracked_clans: 0,
      total_current_cards: 0,
      number_one_rankings: 0,
      sports: [],
    });
  });

  it("gets all current sport rankings for a clan slug", async () => {
    const footballRow = {
      ...clanRow,
      sport: "football",
      card_count: 250,
      ranking: 4,
    };
    queryRowsMock.mockResolvedValue([clanRow, footballRow]);

    await expect(getTcdbClanRankingsBySlug("Milwaukee-Bucks")).resolves.toEqual(
      [
        { ...clanRow, ranking_at: "2026-05-01" },
        { ...footballRow, ranking_at: "2026-05-01" },
      ],
    );

    const [query, values] = queryRowsMock.mock.calls[0] as [string, unknown[]];
    expect(query).toContain("WHERE r.slug = $1");
    expect(query).toContain("ORDER BY r.sport ASC");
    expect(values).toEqual(["milwaukee-bucks"]);
  });

  it("lists clan snapshot history by sport and date", async () => {
    queryRowsMock.mockResolvedValueOnce([
      {
        clan_id: 12,
        sport: "basketball",
        card_count: 136,
        ranking: 1,
        ranking_at: "2026-04-01T00:00:00.000Z",
        difference: 8,
      },
      {
        clan_id: 12,
        sport: "football",
        card_count: 650,
        ranking: 1,
        ranking_at: "2026-05-01T00:00:00.000Z",
        difference: 75,
      },
    ]);

    await expect(listClanTcdbSnapshotHistory(12)).resolves.toEqual([
      {
        clan_id: 12,
        sport: "basketball",
        card_count: 136,
        ranking: 1,
        ranking_at: "2026-04-01",
        difference: 8,
      },
      {
        clan_id: 12,
        sport: "football",
        card_count: 650,
        ranking: 1,
        ranking_at: "2026-05-01",
        difference: 75,
      },
    ]);

    const [query, values] = queryRowsMock.mock.calls[0] as [string, unknown[]];
    expect(query).toContain("FROM dojo.clan_tcdb_snapshot_rt");
    expect(query).toContain("WHERE clan_id = $1::bigint");
    expect(query).toContain("sport");
    expect(query).toContain("ranking");
    expect(query).toContain("difference");
    expect(query).toContain("ORDER BY sport ASC, ranking_at ASC");
    expect(values).toEqual(["12"]);
  });

  it("skips clan snapshot history for invalid ids", async () => {
    await expect(listClanTcdbSnapshotHistory("not-a-number")).resolves.toEqual(
      [],
    );

    expect(queryRowsMock).not.toHaveBeenCalled();
  });

  it("builds cleaned clan ranking public routes", () => {
    expect(TCDB_CLAN_RANKINGS_PATH).toBe("/cardattack/clans");
    expect(getTcdbClanRankingHref({ slug: "milwaukee-bucks" })).toBe(
      "/cardattack/clans/milwaukee-bucks",
    );
  });

  it("returns an empty list for missing or invalid clan slugs", async () => {
    queryRowsMock.mockResolvedValue([]);

    await expect(getTcdbClanRankingsBySlug("missing-clan")).resolves.toEqual(
      [],
    );
    await expect(getTcdbClanRankingsBySlug("Missing Clan")).resolves.toEqual(
      [],
    );

    expect(queryRowsMock).toHaveBeenCalledTimes(1);
  });

  it("returns #1 homie and clan summary rows", async () => {
    queryRowsMock.mockResolvedValueOnce([clanRow]);
    await expect(listNumberOneTcdbClanRankings()).resolves.toEqual([
      { ...clanRow, ranking_at: "2026-05-01" },
    ]);
    expect(queryRowsMock.mock.calls[0][0]).toContain("WHERE r.ranking = 1");

    queryRowsMock.mockResolvedValueOnce([homieRow]);
    await expect(listNumberOneTcdbHomieRankings()).resolves.toEqual([
      { ...homieRow, ranking_at: "2026-05-01" },
    ]);
    expect(queryRowsMock.mock.calls[1][0]).toContain("WHERE ranking = 1");
  });

  it("gets homie ranking detail by slug or numeric fallback", async () => {
    queryOneMock.mockResolvedValueOnce(homieRow);

    await expect(getHomieTcdbRankingByRouteKey(" Freak ")).resolves.toEqual({
      ...homieRow,
      ranking_at: "2026-05-01",
    });

    const [slugQuery, slugValues] = queryOneMock.mock.calls[0] as [
      string,
      unknown[],
    ];
    expect(slugQuery).toContain("FROM dojo.v_homie_tcdb_ranking_route");
    expect(slugQuery).toContain("WHERE tag_slug = $1");
    expect(slugValues).toEqual(["freak"]);

    const fallbackRow = {
      ...homieRow,
      tag_slug: null,
      route_slug: "34",
    };
    queryOneMock.mockResolvedValueOnce(fallbackRow);

    await expect(getHomieTcdbRankingByRouteKey("34")).resolves.toEqual({
      ...fallbackRow,
      ranking_at: "2026-05-01",
    });

    const [idQuery, idValues] = queryOneMock.mock.calls[1] as [
      string,
      unknown[],
    ];
    expect(idQuery).toContain("WHERE homie_id = $1::bigint");
    expect(idQuery).toContain("lower(btrim(name)) <> 'backfill'");
    expect(idValues).toEqual(["34"]);
  });

  it("lists homie snapshot history in chronological order", async () => {
    queryRowsMock.mockResolvedValueOnce([
      {
        homie_id: 34,
        card_count: 450,
        ranking: 2,
        ranking_at: "2026-04-01T00:00:00.000Z",
        difference: 4,
      },
      {
        homie_id: 34,
        card_count: 500,
        ranking: 1,
        ranking_at: "2026-05-01T00:00:00.000Z",
        difference: 5,
      },
    ]);

    await expect(listHomieTcdbSnapshotHistory(34)).resolves.toEqual([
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

    const [query, values] = queryRowsMock.mock.calls[0] as [string, unknown[]];
    expect(query).toContain("FROM dojo.homie_tcdb_snapshot_rt");
    expect(query).toContain("WHERE homie_id = $1::bigint");
    expect(query).toContain("ORDER BY ranking_at ASC");
    expect(values).toEqual(["34"]);
  });

  it("skips homie snapshot history for invalid ids", async () => {
    await expect(listHomieTcdbSnapshotHistory("not-a-number")).resolves.toEqual(
      [],
    );

    expect(queryRowsMock).not.toHaveBeenCalled();
  });

  it("orders clan risers and fallers by recent movement", async () => {
    queryRowsMock.mockResolvedValueOnce([clanRow]);
    await expect(listRecentTcdbClanRisers(3)).resolves.toHaveLength(1);
    const [riserQuery, riserValues] = queryRowsMock.mock.calls[0] as [
      string,
      unknown[],
    ];
    expect(riserQuery).toContain("WHERE r.trend_overall = $1");
    expect(riserQuery).toContain("r.rank_delta DESC NULLS LAST");
    expect(riserValues).toEqual(["up", 3]);

    queryRowsMock.mockResolvedValueOnce([
      {
        ...clanRow,
        trend_overall: "down",
        trend_rank: "down",
        rank_delta: -4,
      },
    ]);
    await expect(listRecentTcdbClanFallers(2)).resolves.toHaveLength(1);
    const [fallerQuery, fallerValues] = queryRowsMock.mock.calls[1] as [
      string,
      unknown[],
    ];
    expect(fallerQuery).toContain("r.rank_delta ASC NULLS LAST");
    expect(fallerValues).toEqual(["down", 2]);
  });
});

describe("clan server sorting", () => {
  it.each(["name", "rank", "cards"] as const)(
    "sorts %s before applying the page limit",
    async (sort) => {
      queryRowsMock.mockReset();
      queryRowsMock
        .mockResolvedValueOnce([clanRow])
        .mockResolvedValueOnce([{ c: "30" }]);
      await listTcdbClanRankings({ page: 2, pageSize: 20, sort });
      const sql = String(queryRowsMock.mock.calls[0][0]);
      expect(sql).toContain(
        sort === "name"
          ? "ORDER BY r.name ASC"
          : sort === "rank"
            ? "ORDER BY r.ranking ASC"
            : "ORDER BY r.card_count DESC",
      );
      expect(sql).toContain("r.clan_id ASC");
      expect(queryRowsMock.mock.calls[0][1]).toEqual([20, 20]);
    },
  );
});
