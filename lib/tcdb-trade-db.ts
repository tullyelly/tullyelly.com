import "server-only";

import {
  buildTcdbCardTrafficRows,
  buildTcdbCardTrafficWindow,
  getServerTodayDateString,
  normalizeTcdbCardTrafficDate,
  type TcdbCardTrafficDay,
} from "@/lib/tcdb-card-traffic";
import { sql } from "@/lib/db";
import { isNextBuild } from "@/lib/env";
import { isDbSkipEnabled } from "@/lib/escape-hatches";

export type TcdbTradeStatus = "Open" | "Completed";
export type TcdbTradeDaySide = "sent" | "received" | "archived";

type TcdbTradeCardCountsRow = {
  received: number | string | null;
  sent: number | string | null;
};

type TcdbTradeSummaryRow = TcdbTradeCardCountsRow & {
  trade_id: string;
  trade_partner_id: number | string;
  tcdb_username: string;
  partner_name: string | null;
  city_state: string | null;
  country: string | null;
  start_date: string | null;
  end_date: string | null;
  section_count: number | string;
  has_completed: boolean;
};

type TcdbTradeDayRow = {
  trade_date: string;
  side: TcdbTradeDaySide;
};

type TcdbCardTrafficDayRow = {
  traffic_date: string;
  sent: number | string | null;
  received: number | string | null;
  sent_trade_count: number | string | null;
  received_trade_count: number | string | null;
};

type TcdbCardTrafficOldestRow = {
  oldest_traffic_date: string | null;
};

export type TcdbTradeCardCounts = {
  received?: number;
  sent?: number;
  total?: number;
};

export type TcdbTradeDay = {
  tradeDate: string;
  side: TcdbTradeDaySide;
};

export type TcdbTradeSummary = TcdbTradeCardCounts & {
  tradeId: string;
  tradePartnerId: number;
  partner: string;
  partnerName?: string;
  cityState?: string;
  country?: string;
  startDate: string;
  endDate?: string;
  sectionCount: number;
  status: TcdbTradeStatus;
};

export function normalizeTcdbTradeId(tradeId: string): string {
  const normalized = tradeId.trim();

  if (!normalized) {
    throw new Error("TCDb trade lookup: tradeId must be a non-empty string.");
  }

  return normalized;
}

function toInteger(value: number | string): number {
  if (typeof value === "number") {
    return value;
  }

  return Number.parseInt(value, 10);
}

function toIntegerWithFallback(
  value: number | string | null | undefined,
  fallback = 0,
): number {
  if (value === null || value === undefined) {
    return fallback;
  }

  const parsed = typeof value === "number" ? value : Number.parseInt(value, 10);
  return Number.isNaN(parsed) ? fallback : parsed;
}

function shouldSkipTcdbCardTrafficDb(): boolean {
  return isNextBuild() || isDbSkipEnabled();
}

function toTradeCardCounts(
  received?: number,
  sent?: number,
): TcdbTradeCardCounts {
  const counts: TcdbTradeCardCounts = {};

  if (received !== undefined) {
    counts.received = received;
  }

  if (sent !== undefined) {
    counts.sent = sent;
  }

  if (received !== undefined || sent !== undefined) {
    counts.total = (received ?? 0) + (sent ?? 0);
  }

  return counts;
}

function toTcdbTradeSummary(row: TcdbTradeSummaryRow): TcdbTradeSummary {
  const received = row.received === null ? undefined : toInteger(row.received);
  const sent = row.sent === null ? undefined : toInteger(row.sent);

  return {
    ...toTradeCardCounts(received, sent),
    tradeId: row.trade_id,
    tradePartnerId: toInteger(row.trade_partner_id),
    partner: row.tcdb_username,
    startDate: row.start_date ?? "",
    sectionCount: toInteger(row.section_count),
    status: row.has_completed ? "Completed" : "Open",
    ...(row.partner_name ? { partnerName: row.partner_name } : {}),
    ...(row.city_state ? { cityState: row.city_state } : {}),
    ...(row.country ? { country: row.country } : {}),
    ...(row.end_date ? { endDate: row.end_date } : {}),
  };
}

export async function getTcdbTradeSummaryFromDb(
  tradeId: string,
): Promise<TcdbTradeSummary | null> {
  const normalizedTradeId = normalizeTcdbTradeId(tradeId);

  const [row] = await sql<TcdbTradeSummaryRow>`
    SELECT
      trade.trade_id,
      partner.id AS trade_partner_id,
      partner.tcdb_username,
      partner.name AS partner_name,
      partner.city_state,
      partner.country,
      TO_CHAR(MIN(day.trade_date), 'YYYY-MM-DD') AS start_date,
      TO_CHAR(
        MAX(day.trade_date) FILTER (WHERE day.side IN ('received', 'archived')),
        'YYYY-MM-DD'
      ) AS end_date,
      COUNT(day.id) AS section_count,
      COALESCE(BOOL_OR(day.side IN ('received', 'archived')), FALSE) AS has_completed,
      trade.received AS received,
      trade.sent AS sent
    FROM dojo.v_experience_trade AS trade
    JOIN dojo.tcdb_trade_partner AS partner
      ON partner.id = trade.trade_partner_id
    LEFT JOIN dojo.v_experience_trade_day AS day
      ON day.trade_id = trade.trade_id
    WHERE trade.trade_id = ${normalizedTradeId}
    GROUP BY trade.id, trade.trade_id, partner.id, partner.tcdb_username,
      partner.name, partner.city_state, partner.country, trade.received, trade.sent
    LIMIT 1
  `;

  if (!row) {
    return null;
  }

  return toTcdbTradeSummary(row);
}

export async function listTcdbTradesFromDb(options?: {
  limit: number;
  propagateFailure?: boolean;
}): Promise<TcdbTradeSummary[]> {
  const rows = await sql<TcdbTradeSummaryRow>`
    SELECT
      trade.trade_id,
      partner.id AS trade_partner_id,
      partner.tcdb_username,
      partner.name AS partner_name,
      partner.city_state,
      partner.country,
      TO_CHAR(MIN(day.trade_date), 'YYYY-MM-DD') AS start_date,
      TO_CHAR(
        MAX(day.trade_date) FILTER (WHERE day.side IN ('received', 'archived')),
        'YYYY-MM-DD'
      ) AS end_date,
      COUNT(day.id) AS section_count,
      COALESCE(BOOL_OR(day.side IN ('received', 'archived')), FALSE) AS has_completed,
      trade.received AS received,
      trade.sent AS sent
    FROM dojo.v_experience_trade AS trade
    JOIN dojo.tcdb_trade_partner AS partner
      ON partner.id = trade.trade_partner_id
    LEFT JOIN dojo.v_experience_trade_day AS day
      ON day.trade_id = trade.trade_id
    GROUP BY trade.id, trade.trade_id, partner.id, partner.tcdb_username,
      partner.name, partner.city_state, partner.country, trade.received, trade.sent
    ORDER BY trade.id DESC
      LIMIT ${options?.limit ?? null}
    `;

  return rows
    .map(toTcdbTradeSummary)
    .sort((a, b) => Number(b.tradeId) - Number(a.tradeId));
}

export async function listTcdbTradeDaysFromDb(
  tradeId: string,
): Promise<TcdbTradeDay[]> {
  const normalizedTradeId = normalizeTcdbTradeId(tradeId);

  const rows = await sql<TcdbTradeDayRow>`
    SELECT
      TO_CHAR(day.trade_date, 'YYYY-MM-DD') AS trade_date,
      day.side
    FROM dojo.v_experience_trade AS trade
    JOIN dojo.v_experience_trade_day AS day
      ON day.trade_id = trade.trade_id
    WHERE trade.trade_id = ${normalizedTradeId}
    ORDER BY day.trade_date ASC
  `;

  return rows.map((row) => ({
    tradeDate: row.trade_date,
    side: row.side,
  }));
}

export async function getTcdbTradeCardCountsFromDb(
  tradeId: string,
): Promise<TcdbTradeCardCounts> {
  const summary = await getTcdbTradeSummaryFromDb(tradeId);

  if (!summary) {
    return {};
  }

  return toTradeCardCounts(summary.received, summary.sent);
}

export async function countTcdbTradeSections(tradeId: string): Promise<number> {
  const summary = await getTcdbTradeSummaryFromDb(tradeId);
  return summary?.sectionCount ?? 0;
}

export async function hasCompletedTcdbTrade(tradeId: string): Promise<boolean> {
  const summary = await getTcdbTradeSummaryFromDb(tradeId);
  return summary?.status === "Completed";
}

export async function listTcdbCardTrafficDaysForChronicleFromDb(
  chronicleDate: string,
  todayDate = getServerTodayDateString(),
): Promise<TcdbCardTrafficDay[]> {
  if (!shouldSkipTcdbCardTrafficDb()) {
    try {
      return await readTrafficDays(chronicleDate, todayDate);
    } catch {
      /* Preserve the legacy list fallback for non-chart callers. */
    }
  }
  return buildTcdbCardTrafficRows(chronicleDate, todayDate);
}

function trafficCount(value: unknown) {
  if (
    (typeof value !== "number" &&
      !(typeof value === "string" && /^\d+$/.test(value))) ||
    !Number.isSafeInteger(Number(value)) ||
    Number(value) < 0
  )
    throw Error("Invalid daily traffic count");
  return Number(value);
}

async function readTrafficDays(chronicleDate: string, todayDate: string) {
  const trafficWindow = buildTcdbCardTrafficWindow(chronicleDate, todayDate);
  const rows = await sql<TcdbCardTrafficDayRow>`
      SELECT
        TO_CHAR(traffic_date, 'YYYY-MM-DD') AS traffic_date,
        sent,
        received,
        sent_trade_count,
        received_trade_count
      FROM dojo.v_experience_trade_card_traffic_day
      WHERE traffic_date BETWEEN ${trafficWindow.startDate}::date
        AND ${trafficWindow.endDate}::date
      ORDER BY traffic_date ASC
    `;

  const dates = new Set(trafficWindow.dates.map((r) => r.date));
  for (const row of rows) {
    if (!dates.delete(row.traffic_date)) throw Error("Unexpected traffic date");
  }
  const trafficByDate = new Map(
    rows.map((row) => [
      row.traffic_date,
      {
        sent: trafficCount(row.sent),
        received: trafficCount(row.received),
        sentTradeCount: trafficCount(row.sent_trade_count),
        receivedTradeCount: trafficCount(row.received_trade_count),
      },
    ]),
  );

  return buildTcdbCardTrafficRows(
    trafficWindow.chronicleDate,
    trafficWindow.todayDate,
    trafficByDate,
  );
}

export async function getTcdbCardTrafficChartRowsForChronicleFromDb(
  chronicleDate: string,
  todayDate = getServerTodayDateString(),
): Promise<TcdbCardTrafficDay[] | null | "unavailable"> {
  const normalizedChronicleDate = normalizeTcdbCardTrafficDate(chronicleDate);

  if (shouldSkipTcdbCardTrafficDb()) {
    return null;
  }

  try {
    const [oldestRow] = await sql<TcdbCardTrafficOldestRow>`
      SELECT
        TO_CHAR(MIN(traffic_date), 'YYYY-MM-DD') AS oldest_traffic_date
      FROM dojo.v_experience_trade_card_traffic_day
    `;
    if (!oldestRow || oldestRow.oldest_traffic_date === undefined)
      return "unavailable";
    const oldestTrafficDate =
      oldestRow.oldest_traffic_date !== null
        ? normalizeTcdbCardTrafficDate(oldestRow.oldest_traffic_date)
        : null;

    if (
      oldestTrafficDate === null ||
      normalizedChronicleDate < oldestTrafficDate
    ) {
      return null;
    }
    return await readTrafficDays(normalizedChronicleDate, todayDate);
  } catch {
    return "unavailable";
  }
}

export async function listTradeMeasurements(tradeId: string) {
  if (isNextBuild() || isDbSkipEnabled()) return [];
  const id = normalizeTcdbTradeId(tradeId);
  const rows = await sql<{
    day: string;
  }>`SELECT DISTINCT to_char(snapshot_date,'YYYY-MM-DD') AS day
 FROM dojo.set_collector_snapshot WHERE tcdb_trade_id=${id}`;
  return rows.map((row) => ({
    tradeDate: row.day,
    side: "measurement" as const,
  }));
}
