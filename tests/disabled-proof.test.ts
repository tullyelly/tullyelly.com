import { test } from "node:test";
import assert from "node:assert/strict";
import {
  disabledProof,
  directDenialProof,
} from "../scripts/automation/disabled-proof";
import { groupInspection } from "../scripts/automation/group-inspect";
import { pilotSql } from "../scripts/automation/writer-groups";
test("require trusted catalog and exact denial from both ready functions", async () => {
  for (const outcome of ["disabled", "drift", "enabled", "other", "code"]) {
    const queries: string[] = [];
    const run = disabledProof({
      async end() {},
      async query(sql) {
        queries.push(sql);
        if (sql === groupInspection)
          return { rows: [{ trusted: outcome !== "drift" }] };
        if (Object.values(pilotSql).some((s) => s.ready === sql)) {
          if (outcome === "enabled" && sql.includes("postal"))
            return { rows: [{ approval: "bad" }] };
          throw Object.assign(
            Error(outcome === "other" ? "WRONG_TARGET" : "OPERATION_DISABLED"),
            { code: outcome === "code" ? "22000" : "42501" },
          );
        }
        return { rows: [] };
      },
    });
    if (outcome === "disabled") {
      await run;
      assert.equal(queries.at(-1), "ROLLBACK");
      assert.equal(
        queries.filter((q) => q.includes("_ready_v1() AS approval")).length,
        2,
      );
    } else await assert.rejects(run);
    assert.equal(queries[0], "BEGIN READ ONLY");
    if (outcome === "drift") assert.equal(queries.at(-1), groupInspection);
    for (const q of queries)
      assert.ok(
        q === groupInspection ||
          /^(BEGIN READ ONLY|SET LOCAL|SAVEPOINT|RELEASE|ROLLBACK|SELECT experiences_api\.(lcs|postal)_ready_v1\(\))/.test(
            q,
          ),
      );
  }
});

test("direct saves require exact denials and always roll back", async () => {
  for (const outcome of [
    "disabled",
    "enabled",
    "drift",
    "invalid",
    "lock",
    "generic",
  ]) {
    const queries: string[] = [];
    const calls: string[] = [];
    const run = directDenialProof({
      async end() {},
      async query(sql, params) {
        queries.push(sql);
        if (sql === groupInspection)
          return { rows: [{ trusted: outcome !== "drift" }] };
        if (Object.values(pilotSql).some((s) => s.save === sql)) {
          calls.push(sql);
          assert.equal(params?.[1], "{}");
          if (outcome === "enabled" && sql.includes("postal"))
            return { rows: [] };
          throw Object.assign(
            Error(
              outcome === "invalid"
                ? "INVALID_INPUT"
                : outcome === "generic"
                  ? "permission denied"
                  : "OPERATION_DISABLED",
            ),
            { code: outcome === "lock" ? "55P03" : "42501" },
          );
        }
        return { rows: [] };
      },
    });
    if (outcome === "disabled") {
      await run;
      assert.deepEqual(
        calls,
        Object.values(pilotSql).map((s) => s.save),
      );
      assert.equal(
        queries.filter((q) => q === "ROLLBACK TO SAVEPOINT denial").length,
        2,
      );
    } else await assert.rejects(run);
    if (outcome === "drift") assert.equal(calls.length, 0);
    assert.equal(queries.at(-1), "ROLLBACK");
    assert.ok(!queries.includes("COMMIT"));
  }
});
