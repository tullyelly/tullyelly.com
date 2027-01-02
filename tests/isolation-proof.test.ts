import { test } from "node:test";
import assert from "node:assert/strict";
import { isolationProof } from "../scripts/automation/isolation-proof";
import { groupInspection } from "../scripts/automation/group-inspect";

for (const mode of [
  "denied",
  "drift",
  "allowed",
  "wrong schema",
  "wrong code",
  "read only",
  "disconnect",
]) {
  test("development group isolation: " + mode, async () => {
    const queries: string[] = [];
    const proof = isolationProof({
      async end() {},
      async query(sql) {
        queries.push(sql);
        if (sql === groupInspection)
          return { rows: [{ trusted: mode !== "drift" }] };
        if (sql.startsWith("SELECT ")) {
          const first = sql.includes("automation_api.");
          if (!first && mode === "allowed") return { rows: [] };
          if (!first && mode === "disconnect") throw Error("connection lost");
          const schema =
            first || mode === "wrong schema"
              ? "automation_api"
              : "cardattack_api";
          throw Object.assign(Error("permission denied for schema " + schema), {
            code: first
              ? "42501"
              : mode === "wrong code"
                ? "P0001"
                : mode === "read only"
                  ? "25006"
                  : "42501",
          });
        }
        return { rows: [] };
      },
    });
    if (mode === "denied") await proof;
    else await assert.rejects(proof);
    assert.equal(queries[0], "BEGIN ISOLATION LEVEL READ COMMITTED READ ONLY");
    assert.equal(queries.at(-1), "ROLLBACK");
    assert.equal(
      queries.filter((q) => q === "ROLLBACK TO SAVEPOINT isolation_probe")
        .length,
      mode === "denied" ? 2 : mode === "drift" ? 0 : 1,
    );
    assert.deepEqual(
      queries.filter((q) => q.startsWith("SELECT ") && q !== groupInspection),
      mode === "drift"
        ? []
        : [
            "SELECT automation_api.bricks_save_v1(NULL::uuid,NULL::jsonb)",
            "SELECT cardattack_api.memberships_add_v1(NULL::uuid,NULL::jsonb)",
          ],
    );
  });
}
