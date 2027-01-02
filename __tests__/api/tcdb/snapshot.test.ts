/** @jest-environment node */
import { POST } from "@/app/api/tcdb/snapshot/route";
import { getEffectivePolicy } from "@/lib/authz/resolve";
import { getCurrentUser } from "@/lib/auth/session";
import { sql } from "@/lib/db";
import { revalidateTag } from "next/cache";

const mockConnect = jest.fn();
jest.mock("@/db/pool", () => ({ getPool: () => ({ connect: mockConnect }) }));
jest.mock("@/lib/db", () => ({ sql: jest.fn() }));
jest.mock("@/lib/auth/session", () => ({ getCurrentUser: jest.fn() }));
jest.mock("@/lib/authz/resolve", () => ({ getEffectivePolicy: jest.fn() }));
jest.mock("next/cache", () => ({ revalidateTag: jest.fn() }));

const key = "tcdb.snapshot.create";
const payload = {
  homie_id: "51",
  card_count: 12,
  ranking: 3,
  difference: -1,
  ranking_at: "2024-01-15",
};
const send = (changes: Record<string, unknown> = {}) =>
  POST(
    new Request("http://example.local/api/tcdb/snapshot", {
      method: "POST",
      body: JSON.stringify({ ...payload, ...changes }),
    }),
  );
const release = jest.fn();
const query = jest.fn();
const policy = {
  revision: 5,
  allow: new Set([key]),
  enabled: new Set([key]),
  deny: new Set<string>(),
};

beforeEach(() => {
  jest.resetAllMocks();
  jest
    .mocked(getCurrentUser)
    .mockResolvedValue({ id: "actor", authzRevision: 5 });
  jest.mocked(getEffectivePolicy).mockResolvedValue(policy);
  jest.mocked(sql).mockResolvedValue([{ revision: 5 }]);
  mockConnect.mockResolvedValue({ query, release });
  query.mockResolvedValue({ rows: [{ id: "81" }] });
});
afterEach(() => jest.restoreAllMocks());

it.each([
  { homie_id: "bad" },
  { homie_id: true },
  { card_count: null },
  { card_count: -1 },
  { ranking: 0 },
  { ranking: 2.4 },
  { ranking: 1, difference: -1 },
  { difference: 0 },
  { ranking_at: "2026-02-30" },
])("rejects invalid measurements %j", async (changes) => {
  expect((await send(changes)).status).toBe(400);
  expect(mockConnect).not.toHaveBeenCalled();
});
it("requires the signed in actor", async () => {
  jest.mocked(getCurrentUser).mockResolvedValue(null);
  expect((await send()).status).toBe(401);
  expect(mockConnect).not.toHaveBeenCalled();
});
it.each([
  { ...policy, deny: new Set([key]) },
  { ...policy, enabled: new Set<string>() },
  { ...policy, allow: new Set<string>() },
  { ...policy, revision: 4 },
])("rejects denied, disabled, absent and stale access", async (p) => {
  jest.mocked(getEffectivePolicy).mockResolvedValue(p);
  expect((await send()).status).toBe(403);
  expect(mockConnect).not.toHaveBeenCalled();
});
it("binds the daily measurement and actor audit on the same connection before refreshing", async () => {
  const res = await send({ ranking: 1, difference: 0 });
  expect(res.status).toBe(201);
  expect(await res.json()).toEqual({ id: "81", status: "ok" });
  expect(mockConnect).toHaveBeenCalledTimes(1);
  expect(
    query.mock.calls.map(([statement]) =>
      statement.trim().split(/\s+/).slice(0, 3).join(" "),
    ),
  ).toEqual([
    "BEGIN",
    "INSERT INTO dojo.homie_tcdb_snapshot",
    "INSERT INTO dojo.audit_log",
    "COMMIT",
  ]);
  expect(query.mock.calls[1][1]).toEqual([51, 12, 1, 0, "2024-01-15"]);
  const [action, actor, meta] = query.mock.calls[2][1];
  expect([action, actor]).toEqual([key, "actor"]);
  expect(JSON.parse(meta)).toEqual({
    ...payload,
    homie_id: 51,
    ranking: 1,
    difference: 0,
    target_table: "dojo.homie_tcdb_snapshot",
    target_id: "81",
  });
  expect(query.mock.invocationCallOrder[3]).toBeLessThan(
    jest.mocked(revalidateTag).mock.invocationCallOrder[0],
  );
  expect(release).toHaveBeenCalledTimes(1);
});
it("rejects a placeholder without auditing", async () => {
  query.mockResolvedValue({ rows: [] });
  expect((await send()).status).toBe(404);
  expect(query.mock.calls[1][0]).toContain("lower(btrim(name)) <> 'backfill'");
  expect(query).toHaveBeenLastCalledWith("ROLLBACK");
  expect(revalidateTag).not.toHaveBeenCalled();
});
it("does not overwrite a concurrent or retried measurement", async () => {
  query.mockResolvedValueOnce({}).mockRejectedValueOnce({
    code: "23505",
    constraint: "homie_tcdb_snapshot_unique_ranking_at",
  });
  const res = await send();
  expect(res.status).toBe(409);
  expect(await res.json()).toEqual({ error: "SNAPSHOT_ALREADY_EXISTS" });
  expect(query).toHaveBeenLastCalledWith("ROLLBACK");
  expect(revalidateTag).not.toHaveBeenCalled();
});
it("rolls back on audit failure", async () => {
  jest.spyOn(console, "error").mockImplementation(() => {});
  query
    .mockResolvedValueOnce({})
    .mockResolvedValueOnce({ rows: [{ id: "81" }] })
    .mockRejectedValueOnce(Error("audit"));
  expect((await send()).status).toBe(500);
  expect(query).toHaveBeenLastCalledWith("ROLLBACK");
  expect(query).not.toHaveBeenCalledWith("COMMIT");
  expect(revalidateTag).not.toHaveBeenCalled();
});
it("discards an uncertain connection without claiming rollback", async () => {
  query.mockImplementation(async (statement: string) => {
    if (statement === "COMMIT") throw Error();
    return { rows: [{ id: "81" }] };
  });
  const res = await send();
  expect(res.status).toBe(503);
  expect(await res.json()).toEqual({ error: "SNAPSHOT_UNCONFIRMED" });
  expect(release).toHaveBeenCalledWith(true);
  expect(revalidateTag).not.toHaveBeenCalled();
});
it("keeps the successful response if invalidation fails", async () => {
  jest.spyOn(console, "error").mockImplementation(() => {});
  jest.mocked(revalidateTag).mockImplementationOnce(() => {
    throw Error();
  });
  const res = await send();
  expect(res.status).toBe(201);
  expect(await res.json()).toEqual({
    id: "81",
    status: "ok",
    refreshPending: true,
  });
  expect(revalidateTag).toHaveBeenCalledWith("homies", { expire: 0 });
});
