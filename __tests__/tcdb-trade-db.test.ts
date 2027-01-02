/** @jest-environment node */

import { readFileSync } from "fs";

const mockSql = jest.fn();

jest.mock("@/lib/db", () => ({
  sql: (strings: TemplateStringsArray, ...values: unknown[]) =>
    mockSql(strings, values),
}));

import {
  countTcdbTradeSections,
  getTcdbTradeCardCountsFromDb,
  getTcdbCardTrafficChartRowsForChronicleFromDb,
  getTcdbTradeSummaryFromDb,
  hasCompletedTcdbTrade,
  listTcdbCardTrafficDaysForChronicleFromDb,
  listTcdbTradeDaysFromDb,
  listTradeMeasurements,
  listTcdbTradesFromDb,
  normalizeTcdbTradeId,
} from "@/lib/tcdb-trade-db";

describe("tcdb trade db helper", () => {
  const originalSkipDb = process.env.SKIP_DB;

  afterEach(() => {
    if (originalSkipDb === undefined) delete process.env.SKIP_DB;
    else process.env.SKIP_DB = originalSkipDb;
  });
  beforeEach(() => {
    // These tests use mocked DB/policy dependencies, never a real connection.
    delete process.env.SKIP_DB;
    mockSql.mockReset();
  });

  it("keeps linked dates separate and skips measurement reads during builds", async () => {
    mockSql.mockResolvedValue([{ day: "2026-05-14" }]);
    await expect(listTradeMeasurements(" pif4 ")).resolves.toEqual([
      { tradeDate: "2026-05-14", side: "measurement" },
    ]);
    expect(mockSql.mock.calls[0][1]).toEqual(["pif4"]);
    process.env.SKIP_DB = "true";
    await expect(listTradeMeasurements("899599")).resolves.toEqual([]);
    expect(mockSql).toHaveBeenCalledTimes(1);
  });

  it("rejects blank trade ids", () => {
    expect(() => normalizeTcdbTradeId("   ")).toThrow(
      "TCDb trade lookup: tradeId must be a non-empty string.",
    );
  });

  it("returns a DB-backed trade summary", async () => {
    mockSql.mockResolvedValue([
      {
        trade_id: "960943",
        trade_partner_id: "2",
        tcdb_username: "Jeff Skinner",
        start_date: "2026-01-24",
        end_date: "2026-01-31",
        section_count: "2",
        has_completed: true,
        received: "5",
        sent: "3",
      },
    ]);

    await expect(getTcdbTradeSummaryFromDb(" 960943 ")).resolves.toEqual({
      tradeId: "960943",
      tradePartnerId: 2,
      partner: "Jeff Skinner",
      startDate: "2026-01-24",
      endDate: "2026-01-31",
      sectionCount: 2,
      status: "Completed",
      received: 5,
      sent: 3,
      total: 8,
    });

    expect(mockSql).toHaveBeenCalledTimes(1);
    const [strings, values] = mockSql.mock.calls[0] as [
      TemplateStringsArray,
      unknown[],
    ];
    expect(strings.join("")).toContain("day.side IN ('received', 'archived')");
    expect(values).toEqual(["960943"]);
  });

  it("returns ordered DB-backed trade-day sides", async () => {
    mockSql.mockResolvedValue([
      { trade_date: "2026-01-24", side: "sent" },
      { trade_date: "2026-01-31", side: "received" },
      { trade_date: "2026-02-07", side: "archived" },
    ]);

    await expect(listTcdbTradeDaysFromDb("960943")).resolves.toEqual([
      { tradeDate: "2026-01-24", side: "sent" },
      { tradeDate: "2026-01-31", side: "received" },
      { tradeDate: "2026-02-07", side: "archived" },
    ]);
  });

  it("lists trade summaries sorted by numeric trade id descending", async () => {
    mockSql.mockResolvedValue([
      {
        trade_id: "960943",
        trade_partner_id: "2",
        tcdb_username: "Jeff Skinner",
        start_date: "2026-01-24",
        end_date: "2026-01-31",
        section_count: "2",
        has_completed: true,
        received: "5",
        sent: "3",
      },
      {
        trade_id: "1001130",
        trade_partner_id: "20",
        tcdb_username: "jamestagli",
        start_date: "2026-03-26",
        end_date: null,
        section_count: "1",
        has_completed: false,
        received: null,
        sent: null,
      },
    ]);

    await expect(listTcdbTradesFromDb()).resolves.toEqual([
      {
        tradeId: "1001130",
        tradePartnerId: 20,
        partner: "jamestagli",
        startDate: "2026-03-26",
        sectionCount: 1,
        status: "Open",
      },
      {
        tradeId: "960943",
        tradePartnerId: 2,
        partner: "Jeff Skinner",
        startDate: "2026-01-24",
        endDate: "2026-01-31",
        sectionCount: 2,
        status: "Completed",
        received: 5,
        sent: 3,
        total: 8,
      },
    ]);
  });

  it("derives counts and completed state from the trade summary query", async () => {
    mockSql
      .mockResolvedValueOnce([
        {
          trade_id: "960943",
          trade_partner_id: "2",
          tcdb_username: "Jeff Skinner",
          start_date: "2026-01-24",
          end_date: "2026-01-31",
          section_count: "2",
          has_completed: true,
          received: "5",
          sent: "3",
        },
      ])
      .mockResolvedValueOnce([
        {
          trade_id: "960943",
          trade_partner_id: "2",
          tcdb_username: "Jeff Skinner",
          start_date: "2026-01-24",
          end_date: "2026-01-31",
          section_count: "2",
          has_completed: true,
          received: "5",
          sent: "3",
        },
      ])
      .mockResolvedValueOnce([
        {
          trade_id: "960943",
          trade_partner_id: "2",
          tcdb_username: "Jeff Skinner",
          start_date: "2026-01-24",
          end_date: "2026-01-31",
          section_count: "2",
          has_completed: true,
          received: "5",
          sent: "3",
        },
      ]);

    await expect(getTcdbTradeCardCountsFromDb("960943")).resolves.toEqual({
      received: 5,
      sent: 3,
      total: 8,
    });
    await expect(countTcdbTradeSections("960943")).resolves.toBe(2);
    await expect(hasCompletedTcdbTrade("960943")).resolves.toBe(true);
  });

  it("lists 10-day card traffic rows and fills missing dates with zero", async () => {
    mockSql.mockResolvedValue([
      {
        traffic_date: "2026-06-24",
        sent: "9",
        received: "6",
        sent_trade_count: "2",
        received_trade_count: "1",
      },
    ]);

    const rows = await listTcdbCardTrafficDaysForChronicleFromDb(
      "2026-06-25",
      "2026-06-29",
    );

    expect(rows).toHaveLength(10);
    expect(rows[0]).toMatchObject({
      date: "2026-06-20",
      slot: 1,
      sent: 0,
      received: 0,
      sentTradeCount: 0,
      receivedTradeCount: 0,
      isChronicleDate: false,
    });
    expect(rows[4]).toMatchObject({
      date: "2026-06-24",
      slot: 5,
      sent: 9,
      received: 6,
      sentTradeCount: 2,
      receivedTradeCount: 1,
      isChronicleDate: false,
    });
    expect(rows[5]).toMatchObject({
      date: "2026-06-25",
      slot: 6,
      sent: 0,
      received: 0,
      sentTradeCount: 0,
      receivedTradeCount: 0,
      isChronicleDate: true,
    });
    expect(rows[9]).toMatchObject({
      date: "2026-06-29",
      slot: 10,
      sent: 0,
      received: 0,
      sentTradeCount: 0,
      receivedTradeCount: 0,
      isChronicleDate: false,
    });

    const [strings, values] = mockSql.mock.calls[0] as [
      TemplateStringsArray,
      unknown[],
    ];
    const queryText = strings.join("");
    expect(queryText).toContain(
      "FROM dojo.v_experience_trade_card_traffic_day",
    );
    expect(queryText).toContain("traffic_date BETWEEN ");
    expect(values).toEqual(["2026-06-20", "2026-06-29"]);
  });

  it("hides chronicle card traffic before the oldest traffic date", async () => {
    mockSql.mockResolvedValue([
      {
        oldest_traffic_date: "2026-01-24",
      },
    ]);

    await expect(
      getTcdbCardTrafficChartRowsForChronicleFromDb("2026-01-23", "2026-06-29"),
    ).resolves.toBeNull();

    expect(mockSql).toHaveBeenCalledTimes(1);
    const [strings] = mockSql.mock.calls[0] as [
      TemplateStringsArray,
      unknown[],
    ];
    const queryText = strings.join("");
    expect(queryText).toContain("MIN(traffic_date)");
    expect(queryText).toContain(
      "FROM dojo.v_experience_trade_card_traffic_day",
    );
  });

  it("shows chronicle card traffic starting on the oldest traffic date", async () => {
    mockSql
      .mockResolvedValueOnce([
        {
          oldest_traffic_date: "2026-01-24",
        },
      ])
      .mockResolvedValueOnce([
        {
          traffic_date: "2026-01-24",
          sent: "8",
          received: "0",
          sent_trade_count: "1",
          received_trade_count: "0",
        },
      ]);

    const rows = await getTcdbCardTrafficChartRowsForChronicleFromDb(
      "2026-01-24",
      "2026-06-29",
    );

    expect(rows).toHaveLength(10);
    expect(rows?.[5]).toMatchObject({
      date: "2026-01-24",
      slot: 6,
      sent: 8,
      received: 0,
      sentTradeCount: 1,
      receivedTradeCount: 0,
      isChronicleDate: true,
    });
    expect(mockSql).toHaveBeenCalledTimes(2);
  });

  it("distinguishes skipped and failed reads from verified empty windows", async () => {
    const load = () =>
      getTcdbCardTrafficChartRowsForChronicleFromDb("2026-06-25", "2026-06-29");
    process.env.SKIP_DB = "true";
    expect(await load()).toBeNull();
    expect(mockSql).not.toHaveBeenCalled();
    delete process.env.SKIP_DB;
    const coverage = [{ oldest_traffic_date: "2026-01-01" }];
    mockSql.mockRejectedValueOnce(Error("coverage"));
    expect(await load()).toBe("unavailable");
    mockSql
      .mockResolvedValueOnce(coverage)
      .mockRejectedValueOnce(Error("daily"));
    expect(await load()).toBe("unavailable");
    mockSql.mockResolvedValueOnce(coverage).mockResolvedValueOnce([
      {
        traffic_date: "2026-06-25",
        sent: "1x",
        received: "0",
        sent_trade_count: 1,
        received_trade_count: 0,
      },
    ]);
    expect(await load()).toBe("unavailable");
    mockSql.mockResolvedValueOnce(coverage).mockResolvedValueOnce([]);
    const empty = await load();
    expect(empty).toHaveLength(10);
    expect(
      Array.isArray(empty) &&
        empty.every((d) => d.sent === 0 && d.received === 0),
    ).toBe(true);
  });

  it("defines sent and completion-side card traffic views", () => {
    const migration = readFileSync(
      "db/migrations/067_split_tcdb_card_traffic_series.sql",
      "utf8",
    );
    const tradeView = readFileSync(
      "db/schema/views/v_tcdb_trade_card_traffic_trade.sql",
      "utf8",
    );
    const dayView = readFileSync(
      "db/schema/views/v_tcdb_trade_card_traffic_day.sql",
      "utf8",
    );

    expect(migration).toContain(
      "CREATE OR REPLACE VIEW dojo.v_tcdb_trade_card_traffic_trade",
    );
    expect(migration).toContain(
      "CREATE OR REPLACE VIEW dojo.v_tcdb_trade_card_traffic_day",
    );
    expect(migration).toContain(
      "FILTER (WHERE day.side IN ('received', 'archived')) AS received_date",
    );
    expect(tradeView).toContain(
      "MIN(day.trade_date) FILTER (WHERE day.side = 'sent') AS sent_date",
    );
    expect(tradeView).toContain(
      "FILTER (WHERE day.side IN ('received', 'archived')) AS received_date",
    );
    expect(dayView).toContain("traffic.sent_date AS traffic_date");
    expect(dayView).toContain("traffic.received_date AS traffic_date");
    expect(dayView).toContain("SUM(traffic.sent) AS sent");
    expect(dayView).toContain("SUM(traffic.received) AS received");
  });
});
