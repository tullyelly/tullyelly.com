import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { connectedProof } from "../scripts/automation/connected-proof";
import { groupInspection } from "../scripts/automation/group-inspect";

for (const outcome of [
  "held",
  "drift",
  "missing",
  "changed",
  "timeout",
  "disconnect",
]) {
  test("connected diagnostic " + outcome, async () => {
    const calls: string[] = [];
    let prompted = false;
    const result = connectedProof(
      {
        async end() {},
        async query(sql) {
          calls.push(sql);
          if (sql === groupInspection)
            return { rows: [{ trusted: outcome !== "drift" }] };
          if (sql === "SELECT pg_backend_pid() AS pid") {
            if (prompted && outcome === "disconnect")
              throw Error("disconnected");
            return {
              rows:
                outcome === "missing"
                  ? []
                  : [{ pid: prompted && outcome === "changed" ? 2 : 1 }],
            };
          }
          return { rows: [] };
        },
      },
      async () => {
        prompted = true;
        if (outcome === "timeout") throw Error("timeout");
      },
    );
    if (outcome === "held") await result;
    else await assert.rejects(result);
    assert.equal(prompted, !["drift", "missing"].includes(outcome));
    assert.equal(calls[0], "BEGIN ISOLATION LEVEL READ COMMITTED READ ONLY");
    assert.ok(
      calls.includes("SET LOCAL application_name='WU-1662:connected:138'"),
    );
    assert.equal(calls.at(-1), "ROLLBACK");
  });
}
test("owner diagnostic requires exact drain exceptions in a single development rollback", () => {
  const sql = readFileSync(
    "db/diagnostics/experiences/connected-denial.sql",
    "utf8",
  );
  assert.match(sql, /^BEGIN;/m);
  assert.match(sql, /ROLLBACK;\s*$/);
  assert.doesNotMatch(
    sql,
    /\b(COMMIT|GRANT|CREATE|ALTER|INSERT|DELETE|TRUNCATE)\b/i,
  );
  assert.ok(
    sql.indexOf("IS DISTINCT FROM 'br-crimson-fog-ae22ws22'") <
      sql.indexOf("LOCK TABLE"),
  );
  assert.match(sql, /SELECT pid INTO STRICT client/);
  assert.match(sql, /pid=client/);
  assert.match(sql, /denials<>3/);
  assert.match(sql, /EXCEPTION WHEN SQLSTATE 'P0001'/);
  assert.match(sql, /SQLERRM IS DISTINCT FROM expected THEN RAISE/);
  assert.match(sql, /ERRCODE='P0004'/);
  assert.equal(sql.match(/UPDATE experiences_private\./g)?.length, 2);
});
