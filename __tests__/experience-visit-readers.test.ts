/** @jest-environment node */
jest.mock("server-only", () => ({}));
const mockSql = jest.fn();
jest.mock("@/lib/db", () => ({
  sql: (strings: TemplateStringsArray, ...values: unknown[]) =>
    mockSql(strings.join("?"), values),
}));
import {
  listUspsSummariesFromDb,
  getUspsSummaryFromDb,
  listUspsDaysFromDb,
} from "@/lib/usps-db";
import {
  listLcsSummariesFromDb,
  getLcsSummaryFromDb,
  listLcsDaysFromDb,
} from "@/lib/lcs-db";

const original = process.env;
beforeEach(() => {
  process.env = { ...original, NODE_ENV: "development" };
  delete process.env.JEST_WORKER_ID;
  delete process.env.SKIP_DB;
  delete process.env.NEXT_PHASE;
  mockSql.mockReset().mockResolvedValue([]);
});
afterEach(() => {
  process.env = original;
});

for (const [kind, list, detail, days] of [
  ["lcs", listLcsSummariesFromDb, getLcsSummaryFromDb, listLcsDaysFromDb],
  ["usps", listUspsSummariesFromDb, getUspsSummaryFromDb, listUspsDaysFromDb],
] as const) {
  test(kind + " keeps ordering, parameters and duplicate stops", async () => {
    await list({ limit: 5 });
    await detail("/Example/");
    mockSql.mockResolvedValueOnce([
      { visit_date: "2026-03-01" },
      { visit_date: "2026-03-01" },
    ]);
    expect(await days("/Example/")).toEqual([
      { visitDate: "2026-03-01" },
      { visitDate: "2026-03-01" },
    ]);
    expect(mockSql.mock.calls.map((call) => call[1])).toEqual([
      [5],
      ["example"],
      ["example"],
    ]);
    for (const [query] of mockSql.mock.calls) {
      expect(query).toContain("FROM dojo.v_experience_visits");
      expect(query).toContain("WHERE kind = '" + kind + "'");
    }
    expect(mockSql.mock.calls[0][0]).toContain("COUNT(visit_date)");
    expect(mockSql.mock.calls[0][0]).toContain("DESC NULLS LAST");
    expect(mockSql.mock.calls[2][0]).toContain("visit_date IS NOT NULL");
  });
  test(
    kind + " does not retry a failed reader against legacy data",
    async () => {
      mockSql.mockRejectedValueOnce(new Error("offline"));
      await expect(list({ limit: 1, propagateFailure: true })).rejects.toThrow(
        "offline",
      );
      expect(mockSql).toHaveBeenCalledTimes(1);
    },
  );
}
