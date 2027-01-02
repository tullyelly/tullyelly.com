import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { inflightProof } from "../scripts/automation/inflight-proof";
import { groupInspection } from "../scripts/automation/group-inspect";
import { pilotSql } from "../scripts/automation/writer-groups";

for (const outcome of [
  "denied",
  "drift",
  "timeout",
  "changed",
  "multiple",
  "disconnect",
  "allowed",
  "lock timeout",
  "other denial",
]) {
  test("in-flight save: " + outcome, async () => {
    const calls: string[] = [];
    const phases: number[] = [];
    let announced = false,
      clock = 0;
    const proof = inflightProof(
      {
        async end() {},
        async query(sql, params) {
          calls.push(sql);
          if (sql === groupInspection)
            return { rows: [{ trusted: outcome !== "drift" }] };
          if (sql.includes("pg_catalog.pg_locks")) {
            assert.ok(announced);
            phases.push(Number(params?.[0]));
            if (outcome === "multiple")
              return { rows: [{ pid: 17 }, { pid: 18 }] };
            if (outcome === "disconnect") throw Error("disconnected");
            return {
              rows: [
                { pid: outcome === "changed" && phases.length === 2 ? 18 : 17 },
              ],
            };
          }
          if (sql.startsWith("SELECT experiences_api.")) {
            assert.deepEqual(params, [
              "00000000-0000-4000-8000-000000000000",
              "{}",
              "0".repeat(64),
            ]);
            if (outcome === "allowed") return { rows: [] };
            throw Object.assign(
              Error(
                outcome === "other denial"
                  ? "WRONG_TARGET"
                  : "OPERATION_DISABLED",
              ),
              { code: outcome === "lock timeout" ? "55P03" : "42501" },
            );
          }
          return { rows: [] };
        },
      },
      () => {
        announced = true;
      },
      () => (outcome === "timeout" ? (clock += 121000) : 0),
    );
    if (outcome === "denied") {
      await proof;
      assert.deepEqual(phases, [13801, 13802, 13803, 13804]);
      const lcs = pilotSql["card.lcs.save.v1"].save,
        postal = pilotSql["experience.postal.save.v1"].save;
      assert.deepEqual(
        calls.filter((s) => s.startsWith("SELECT experiences_api.")),
        [lcs, postal, lcs, postal],
      );
      assert.equal(
        calls.filter((s) => s === "ROLLBACK TO SAVEPOINT inflight").length,
        4,
      );
      assert.deepEqual(
        calls.filter((s) => s.startsWith("SET LOCAL application_name")),
        [138, 13801, 13802, 13803].map(
          (n) => `SET LOCAL application_name='WU-1662:inflight:${n}'`,
        ),
      );
    } else await assert.rejects(proof);
    assert.equal(announced, outcome !== "drift");
    assert.equal(calls.at(-1), "ROLLBACK");
  });
}
test("development owner observes four waits with no control changes", () => {
  const sql = readFileSync(
    "db/diagnostics/experiences/inflight-denial.sql",
    "utf8",
  );
  assert.ok(sql.includes("IS DISTINCT FROM 'br-crimson-fog-ae22ws22'"));
  assert.match(sql, /pg_blocking_pids\(client\)=ARRAY\[pg_backend_pid\(\)\]/);
  assert.match(sql, /pg_try_advisory_xact_lock\(1662,13800\+phase\)/);
  assert.match(sql, /Missing denial acknowledgement/);
  assert.equal(sql.match(/FOR NO KEY UPDATE/g)?.length, 4);
  const wait = sql.indexOf("pg_blocking_pids(client)");
  const conflict = sql.indexOf("FOR NO KEY UPDATE NOWAIT");
  const release = sql.indexOf("EXCEPTION WHEN SQLSTATE 'Z1662'");
  const reacquire = sql.lastIndexOf("FOR NO KEY UPDATE");
  const unwind = sql.indexOf("EXCEPTION WHEN SQLSTATE 'Z1663'");
  assert.ok(
    wait > 0 &&
      wait < conflict &&
      conflict < release &&
      release < reacquire &&
      reacquire < unwind,
  );
  assert.match(sql, /mode='RowShareLock' AND pid=client/);
  assert.match(sql, /pid NOT IN \(client,pg_backend_pid\(\)\)/);
  assert.match(sql, /EXCEPTION WHEN lock_not_available THEN/);
  assert.match(sql, /could not obtain lock on row in relation/);
  assert.match(sql, /observed<>4 OR conflicts<>2 OR released<>2/);
  assert.doesNotMatch(
    sql.replaceAll("FOR NO KEY UPDATE", ""),
    /\b(INSERT|DELETE|UPDATE|TRUNCATE|COMMIT|ALTER|GRANT|CREATE)\b/i,
  );
  assert.match(sql, /ROLLBACK;\s*$/);
});
