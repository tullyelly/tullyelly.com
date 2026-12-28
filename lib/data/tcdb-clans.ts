import "server-only";

import { asDateString } from "@/lib/dates";
import { queryRows } from "@/lib/db";
import { withDbRetry } from "@/lib/db/retry";
import type { RankingMeta, Trend } from "@/lib/data/tcdb";

export type ClanRankingRow = {
  clan_id: number;
  name: string;
  slug: string;
  sport: string;
  card_count: number;
  ranking: number;
  ranking_at: string;
  difference: number;
  rank_delta: number | null;
  diff_delta: number | null;
  trend_rank: Trend;
  trend_overall: Trend;
  diff_sign_changed: boolean;
};

export type ClanRankingResponse = {
  data: ClanRankingRow[];
  meta: RankingMeta & { sport?: string };
};

type SportTotal = {
  sport: string;
  cards: number;
  teams: number;
  leader: { name: string; slug: string; rank: number; tied: number } | null;
};

export type ClanCollectionScoreboard = {
  tracked_clans: number;
  total_current_cards: number;
  number_one_rankings: number;
  sportTotals: SportTotal[];
  sports: string[];
};

export type ClanTcdbSnapshotRow = {
  clan_id: number;
  sport: string;
  card_count: number;
  ranking: number;
  ranking_at: string;
  difference: number;
};

const TCDB_CLAN_TABLE = "dojo.clan_tcdb_ranking_rt" as const;
const CLAN_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

type DbClanRankingRow = ClanRankingRow;
type DbClanTcdbSnapshotRow = ClanTcdbSnapshotRow;
type DbClanCollectionScoreboard = {
  tracked_clans: number | string;
  total_current_cards: number | string;
  number_one_rankings: number | string;
  totals: SportTotal[] | null;
  sports: string[] | null;
};

function normalizeClanRankingRow(row: DbClanRankingRow): ClanRankingRow {
  const ranking_at = asDateString(row.ranking_at);
  if (!ranking_at) {
    throw new Error("Invalid ranking_at value from database");
  }
  return { ...row, ranking_at };
}

function normalizeClanSnapshotRow(
  row: DbClanTcdbSnapshotRow,
): ClanTcdbSnapshotRow {
  const ranking_at = asDateString(row.ranking_at);
  if (!ranking_at) {
    throw new Error("Invalid ranking_at value from clan snapshot history");
  }

  return { ...row, ranking_at };
}

function normalizeSlug(slug: string): string | null {
  const normalized = slug.trim().toLowerCase();
  return CLAN_SLUG_PATTERN.test(normalized) ? normalized : null;
}

function normalizeInteger(value: number | string, field: string): number {
  const normalized = typeof value === "number" ? value : Number(value);
  if (!Number.isSafeInteger(normalized)) {
    throw new Error(`Invalid ${field} value from database`);
  }
  return normalized;
}

export async function listTcdbClanRankings(opts: {
  page: number;
  pageSize: number;
  q?: string;
  sport?: string;
  trend?: Trend;
  sort?: "cards" | "name" | "rank";
}): Promise<ClanRankingResponse> {
  const page = Math.max(1, Number(opts.page ?? 1));
  const pageSize = Math.max(1, Math.min(200, Number(opts.pageSize ?? 50)));
  const q = (opts.q ?? "").trim();
  const sport = opts.sport ? normalizeSlug(opts.sport) : null;
  const trend = opts.trend;
  const order =
    opts.sort === "name"
      ? "r.name ASC, r.sport ASC, r.clan_id ASC"
      : opts.sort === "rank"
        ? "r.ranking ASC, r.card_count DESC, r.clan_id ASC, r.sport ASC"
        : "r.card_count DESC, r.ranking ASC, r.ranking_at DESC, r.clan_id ASC, r.sport ASC";

  const where: string[] = [];
  const params: unknown[] = [];
  let i = 1;

  if (q) {
    where.push(
      `(r.name ILIKE $${i} OR r.slug ILIKE $${i} OR r.sport ILIKE $${i})`,
    );
    i += 1;
    params.push(`%${q}%`);
  }
  if (sport) {
    where.push(`r.sport = $${i++}`);
    params.push(sport);
  }
  if (trend) {
    where.push(`r.trend_overall = $${i++}`);
    params.push(trend);
  }
  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const offset = (page - 1) * pageSize;

  const rows = await withDbRetry(() =>
    queryRows<DbClanRankingRow>(
      `
        SELECT r.clan_id,
               r.name,
               r.slug,
               r.sport,
               r.card_count,
               r.ranking,
               r.ranking_at::text AS ranking_at,
               r.difference,
               r.rank_delta,
               r.diff_delta,
               r.trend_rank,
               r.trend_overall,
               r.diff_sign_changed
        FROM ${TCDB_CLAN_TABLE} AS r
        JOIN dojo.clan AS c
          ON c.id = r.clan_id
        ${whereSql}
        ORDER BY ${order}
        LIMIT $${i++} OFFSET $${i++}
      `,
      [...params, pageSize, offset],
    ),
  );

  const data = rows.map(normalizeClanRankingRow);

  const [{ c: totalStr } = { c: "0" }] = await withDbRetry(() =>
    queryRows<{ c: string }>(
      `
        SELECT COUNT(*)::text AS c
        FROM ${TCDB_CLAN_TABLE} AS r
        JOIN dojo.clan AS c
          ON c.id = r.clan_id
        ${whereSql}
      `,
      params,
    ),
  );
  const total = Number(totalStr) || 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return {
    data,
    meta: {
      page,
      pageSize,
      total,
      totalPages,
      q: q || undefined,
      trend,
      ...(sport ? { sport } : {}),
    },
  };
}

export async function getTcdbClanCollectionScoreboard(): Promise<ClanCollectionScoreboard> {
  const [row] = await withDbRetry(() =>
    queryRows<DbClanCollectionScoreboard>(
      `
        WITH rankings AS (
          SELECT clan_id, name, slug, sport, card_count, ranking FROM ${TCDB_CLAN_TABLE}
        ), by_sport AS (
          SELECT sport, SUM(card_count) AS cards, COUNT(DISTINCT clan_id) AS teams
          FROM rankings GROUP BY sport
        ), leaders AS (
          SELECT DISTINCT ON (sport) sport, name, slug, ranking,
                 COUNT(*) OVER (PARTITION BY sport, ranking) - 1 AS tied
          FROM rankings WHERE ranking > 0
          ORDER BY sport, ranking, name, clan_id
        )
        SELECT (SELECT jsonb_agg(jsonb_build_object(
                          'sport', sport, 'cards', cards, 'teams', teams,
                          'leader', CASE WHEN ranking IS NOT NULL THEN
                            jsonb_build_object('name', name, 'slug', slug, 'rank', ranking, 'tied', tied)
                          END)
                        ORDER BY cards DESC, sport) FROM by_sport LEFT JOIN leaders USING (sport)) AS totals,
               COUNT(DISTINCT r.clan_id)::text AS tracked_clans,
               COALESCE(SUM(r.card_count), 0)::text AS total_current_cards,
               COUNT(*) FILTER (WHERE r.ranking = 1)::text AS number_one_rankings,
               COALESCE(
                 ARRAY_AGG(DISTINCT r.sport ORDER BY r.sport),
                 ARRAY[]::text[]
               ) AS sports
        FROM rankings AS r
      `,
    ),
  );

  if (!row) {
    return {
      tracked_clans: 0,
      total_current_cards: 0,
      number_one_rankings: 0,
      sports: [],
      sportTotals: [],
    };
  }

  return {
    tracked_clans: normalizeInteger(row.tracked_clans, "tracked_clans"),
    total_current_cards: normalizeInteger(
      row.total_current_cards,
      "total_current_cards",
    ),
    number_one_rankings: normalizeInteger(
      row.number_one_rankings,
      "number_one_rankings",
    ),
    sports: row.sports ?? [],
    sportTotals: (row.totals ?? []).map(({ sport, cards, teams, leader }) => ({
      sport,
      leader,
      teams: normalizeInteger(teams, "teams"),
      cards: normalizeInteger(cards, "cards"),
    })),
  };
}

export async function getTcdbClanRankingsBySlug(
  slug: string,
): Promise<ClanRankingRow[]> {
  const normalizedSlug = normalizeSlug(slug);
  if (!normalizedSlug) return [];

  const rows = await withDbRetry(() =>
    queryRows<DbClanRankingRow>(
      `
        SELECT r.clan_id,
               r.name,
               r.slug,
               r.sport,
               r.card_count,
               r.ranking,
               r.ranking_at::text AS ranking_at,
               r.difference,
               r.rank_delta,
               r.diff_delta,
               r.trend_rank,
               r.trend_overall,
               r.diff_sign_changed
        FROM ${TCDB_CLAN_TABLE} AS r
        JOIN dojo.clan AS c
          ON c.id = r.clan_id
        WHERE r.slug = $1
        ORDER BY r.sport ASC
      `,
      [normalizedSlug],
    ),
  );

  return rows.map(normalizeClanRankingRow);
}

export async function listClanTcdbSnapshotHistory(
  clanId: number | string,
): Promise<ClanTcdbSnapshotRow[]> {
  const normalizedClanId = String(clanId).trim();
  if (!/^\d+$/.test(normalizedClanId)) return [];

  const rows = await withDbRetry(() =>
    queryRows<DbClanTcdbSnapshotRow>(
      `
        SELECT clan_id,
               sport,
               card_count,
               ranking,
               ranking_at::text AS ranking_at,
               difference
        FROM dojo.clan_tcdb_snapshot_rt
        WHERE clan_id = $1::bigint
        ORDER BY sport ASC, ranking_at ASC
      `,
      [normalizedClanId],
    ),
  );

  return rows.map(normalizeClanSnapshotRow);
}

export async function listNumberOneTcdbClanRankings(): Promise<
  ClanRankingRow[]
> {
  const rows = await withDbRetry(() =>
    queryRows<DbClanRankingRow>(
      `
        SELECT r.clan_id,
               r.name,
               r.slug,
               r.sport,
               r.card_count,
               r.ranking,
               r.ranking_at::text AS ranking_at,
               r.difference,
               r.rank_delta,
               r.diff_delta,
               r.trend_rank,
               r.trend_overall,
               r.diff_sign_changed
        FROM ${TCDB_CLAN_TABLE} AS r
        JOIN dojo.clan AS c
          ON c.id = r.clan_id
        WHERE r.ranking = 1
        ORDER BY r.card_count DESC, r.name ASC, r.sport ASC
      `,
    ),
  );

  return rows.map(normalizeClanRankingRow);
}

export async function listTopTcdbClanRankings(
  limit = 5,
): Promise<ClanRankingRow[]> {
  const safeLimit = Math.max(1, Math.min(50, Math.floor(limit)));
  const rows = await withDbRetry(() =>
    queryRows<DbClanRankingRow>(
      `
        SELECT r.clan_id,
               r.name,
               r.slug,
               r.sport,
               r.card_count,
               r.ranking,
               r.ranking_at::text AS ranking_at,
               r.difference,
               r.rank_delta,
               r.diff_delta,
               r.trend_rank,
               r.trend_overall,
               r.diff_sign_changed
        FROM ${TCDB_CLAN_TABLE} AS r
        JOIN dojo.clan AS c
          ON c.id = r.clan_id
        ORDER BY r.card_count DESC, r.ranking ASC, r.ranking_at DESC, r.sport ASC
        LIMIT $1
      `,
      [safeLimit],
    ),
  );

  return rows.map(normalizeClanRankingRow);
}

async function listRecentTcdbClanMovers(
  trend: Extract<Trend, "up" | "down">,
  limit = 5,
): Promise<ClanRankingRow[]> {
  const safeLimit = Math.max(1, Math.min(50, Math.floor(limit)));
  const direction = trend === "up" ? "DESC" : "ASC";
  const rows = await withDbRetry(() =>
    queryRows<DbClanRankingRow>(
      `
        SELECT r.clan_id,
               r.name,
               r.slug,
               r.sport,
               r.card_count,
               r.ranking,
               r.ranking_at::text AS ranking_at,
               r.difference,
               r.rank_delta,
               r.diff_delta,
               r.trend_rank,
               r.trend_overall,
               r.diff_sign_changed
        FROM ${TCDB_CLAN_TABLE} AS r
        JOIN dojo.clan AS c
          ON c.id = r.clan_id
        WHERE r.trend_overall = $1
        ORDER BY r.ranking_at DESC,
                 r.rank_delta ${direction} NULLS LAST,
                 r.diff_delta ${direction} NULLS LAST,
                 r.card_count DESC,
                 r.name ASC,
                 r.sport ASC
        LIMIT $2
      `,
      [trend, safeLimit],
    ),
  );

  return rows.map(normalizeClanRankingRow);
}

export async function listRecentTcdbClanRisers(
  limit = 5,
): Promise<ClanRankingRow[]> {
  return listRecentTcdbClanMovers("up", limit);
}

export async function listRecentTcdbClanFallers(
  limit = 5,
): Promise<ClanRankingRow[]> {
  return listRecentTcdbClanMovers("down", limit);
}
