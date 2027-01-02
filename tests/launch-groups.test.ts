import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
  executeLaunchCapture,
  launchApproval,
  launchGroups,
  parseLaunchRequest,
  type LaunchContext,
  type LaunchOperation,
} from "../scripts/automation/launch-groups";
import { launchSessionSql } from "../scripts/automation/launch-session";
const on = "2026-12-28",
  base = { subject: randomUUID(), stop: 1, on };
const inputs = {
  "card.lcs.save.v1": { ...base, venue: "hobby" },
  "experience.meal.save.v1": base,
  "experience.antique.save.v1": { ...base, action: "visit" },
  "experience.postal.save.v1": { ...base, state: "WI", citySlug: "menasha" },
  "experience.play.save.v1": { ...base, action: "session" },
  "experience.listen.save.v1": { ...base, action: "listen", key: "record" },
  "card.trade.save.v1": {
    ...base,
    action: "sent",
    tradeId: "123",
    partner: "1",
  },
  "card.sets.save.v1": {
    ...base,
    slug: "s",
    capacity: 20,
    baseId: null,
    expected: null,
    mode: "replace",
    value: 1,
  },
  "card.link.save.v1": {
    on,
    snapshot: "1",
    owner: "1",
    family: "set",
    balance: 2,
    expectedLinks: 0,
    lot: "1",
    key: "x",
  },
} satisfies Record<LaunchOperation, unknown>;
const token = randomUUID(),
  operation = "card.lcs.save.v1";
const policy = {
  group: "experiences",
  environment: "production",
  expiresAt: new Date(Date.now() + 600000).toISOString(),
  approvals: { [operation]: token },
};
test("deny stale, mixed and ambiguous policy", () => {
  for (const patch of [
    { group: "collections" },
    { environment: "development" },
    { expiresAt: new Date(0).toISOString() },
    { approvals: {} },
    { approvals: { ...policy.approvals, "experience.play.save.v1": token } },
    { approvals: { ...policy.approvals, "card.link.save.v1": randomUUID() } },
  ])
    assert.throws(() =>
      launchApproval("experiences", "production", operation, {
        ...policy,
        ...patch,
      }),
    );
  for (const op of ["card.link.save.v1", "bricks", "relationships"])
    assert.throws(() => parseLaunchRequest("experiences", { operation: op }));
});
function mock(op: LaunchOperation, fault = "") {
  const group = launchGroups.experiences.some((x) => x === op)
    ? "experiences"
    : "collections";
  const name = group + "_api." + op.split(".")[1],
    requestId = randomUUID();
  let sessions = 0,
    commits = 0,
    receipt: unknown,
    revoked = false;
  const context: LaunchContext = {
    group,
    development: false,
    decision: () => ({
      ...policy,
      group,
      approvals: revoked ? {} : { [op]: token },
    }),
    async authorize() {},
    async checkArtifact() {},
    async inspect() {
      return { trusted: fault !== "artifact" };
    },
    audit() {},
    async open() {
      const index = ++sessions;
      return {
        async end() {},
        async query(sql, args) {
          if (sql === "COMMIT" && index === 1) {
            commits++;
            revoked = fault === "after";
          }
          if (sql === launchSessionSql) {
            assert.deepEqual(args, [
              group + "_runtime_prod",
              "br-withered-snow-aea0yck6",
              group,
              [name],
              policy.expiresAt,
            ]);
            return { rows: [{ trusted: fault !== "session" }] };
          }
          if (!sql.startsWith("SELECT")) return { rows: [] };
          if (sql === "SELECT " + name + "_ready_v1() AS approval")
            return { rows: [{ approval: fault === "wrong" ? null : token }] };
          if (
            sql ===
            "SELECT " + name + "_save_v1($1::uuid,$2::jsonb,$3::text) AS result"
          ) {
            assert.equal(index, 1);
            assert.equal(args?.[0], requestId);
            receipt = {
              ok: true,
              id: randomUUID(),
              requestId,
              on,
              lot: null,
              outcome: "saved",
              fingerprint: args?.[2],
            };
            revoked = fault === "before";
            return { rows: [{ result: receipt }] };
          }
          if (
            sql ===
            "SELECT " + name + "_commit_v1($1::uuid,$2::text) AS allowed"
          )
            return { rows: [{ allowed: fault !== "deny" }] };
          assert.equal(
            sql,
            "SELECT receipt,verified FROM " +
              name +
              "_read_v1($1::uuid,$2::jsonb)",
          );
          assert.equal(index, 2);
          return { rows: [{ receipt, verified: fault !== "mismatch" }] };
        },
      };
    },
  };
  return {
    run: () =>
      executeLaunchCapture(context, {
        operation: op,
        requestId,
        input: inputs[op],
      }),
    stats: () => [sessions, commits],
  };
}
for (const op of [...launchGroups.experiences, ...launchGroups.collections])
  test(op, async () => {
    const m = mock(op);
    await m.run();
    assert.deepEqual(m.stats(), [2, 1]);
  });
for (const fault of [
  "before",
  "after",
  "deny",
  "wrong",
  "mismatch",
  "artifact",
  "session",
])
  test(fault, async () => {
    const m = mock(operation, fault);
    await assert.rejects(m.run);
    assert.equal(m.stats()[1], ["after", "mismatch"].includes(fault) ? 1 : 0);
  });

test("one decision covers a named subset independent of key order", () => {
  const other = randomUUID();
  const selected = launchApproval("experiences", "production", operation, {
    ...policy,
    approvals: { "experience.postal.save.v1": other, [operation]: token },
  });
  assert.deepEqual(selected.approved, [
    "experiences_api.lcs",
    "experiences_api.postal",
  ]);
  assert.equal(selected.token, token);
  assert.throws(
    () =>
      launchApproval(
        "experiences",
        "production",
        "experience.meal.save.v1",
        policy,
      ),
    /OPERATION_DISABLED/,
  );
});

test("reject target, SQL and actor overrides in a request", () => {
  for (const patch of [
    { role: "admin" },
    { actor: randomUUID() },
    { sql: "SELECT 1" },
    { environment: "production" },
  ]) {
    assert.throws(() =>
      parseLaunchRequest("experiences", {
        operation,
        requestId: randomUUID(),
        input: inputs[operation],
        ...patch,
      }),
    );
  }
});

test("development and production bindings are distinct and deny ambiguous rows", async () => {
  const { checkLaunchSession } =
    await import("../scripts/automation/launch-session");
  const approved = ["collections_api.sets"];
  for (const rows of [
    [],
    [{ trusted: true }, { trusted: true }],
    [{ trusted: 1 }],
  ]) {
    const queries: string[] = [];
    await assert.rejects(
      checkLaunchSession(
        {
          async end() {},
          async query(sql, args) {
            queries.push(sql);
            if (args)
              assert.deepEqual(args, [
                "collections_runtime_dev",
                "br-crimson-fog-ae22ws22",
                "collections",
                approved,
                policy.expiresAt,
              ]);
            return { rows };
          },
        },
        "collections",
        true,
        approved,
        policy.expiresAt,
      ),
      /GROUP_POLICY_MISMATCH/,
    );
    assert.deepEqual(queries, [
      "SET LOCAL search_path=pg_catalog,pg_temp",
      launchSessionSql,
    ]);
  }
});
