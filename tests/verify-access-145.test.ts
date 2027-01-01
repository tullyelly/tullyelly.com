import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { buildSync } from "esbuild";
import {
  verifyAccess,
  identitySql,
} from "../scripts/automation/verify-access-145";
import { launchSessionSql } from "../scripts/automation/launch-session";
function fixture(mode = "disabled") {
  const statements: string[] = [];
  const db = {
    async end() {},
    async query(sql: string) {
      statements.push(sql);
      if (sql === identitySql || sql === launchSessionSql)
        return { rows: [{ trusted: mode !== "drift" }] };
      if (sql.endsWith("_ready_v1()") && mode !== "enabled")
        throw Object.assign(
          new Error(mode === "other" ? "WRONG_TARGET" : "OPERATION_DISABLED"),
          { code: mode === "code" ? "XX000" : "42501" },
        );
      return { rows: [] };
    },
  };
  return { db, statements };
}
for (const target of [
  "collections-dev",
  "collections-prod",
  "experiences-dev",
  "experiences-prod",
] as const) {
  test(
    target +
      " checks only named readiness functions and recovers each savepoint",
    async () => {
      const { db, statements } = fixture();
      await verifyAccess(db, target, "role", "branch", "expiry");
      const names = target.startsWith("collections")
        ? ["trade", "sets", "link"]
        : ["lcs", "postal", "meal", "antique", "play", "listen"];
      const schema = target.split("-")[0] + "_api.";
      assert.deepEqual(
        statements.slice(3),
        names.flatMap((n) => [
          "SAVEPOINT closed_operation",
          "SELECT " + schema + n + "_ready_v1()",
          "ROLLBACK TO SAVEPOINT closed_operation",
          "RELEASE SAVEPOINT closed_operation",
        ]),
      );
    },
  );
}
for (const mode of ["drift", "enabled", "other", "code"])
  test("reject " + mode, async () => {
    const { db, statements } = fixture(mode);
    await assert.rejects(
      verifyAccess(db, "collections-prod", "role", "branch", "expiry"),
    );
    assert.equal(
      statements.filter((s) => s.endsWith("_ready_v1()")).length,
      mode === "drift" ? 0 : 1,
    );
  });
test("the pinned 145 launcher matches the diagnostic", () => {
  const bundle = buildSync({
    entryPoints: ["scripts/automation/verify-access-145.ts"],
    bundle: true,
    platform: "node",
    format: "cjs",
    write: false,
  }).outputFiles[0].contents;
  const hash = (data: Uint8Array | string) =>
    createHash("sha256").update(data).digest("hex");
  const helper = readFileSync(
    "deployment/experiences/verify-closed.py",
    "utf8",
  ).trimEnd();
  const script = readFileSync("deployment/experiences/verify-145.sh", "utf8");
  assert.ok(helper.includes(hash(bundle)));
  assert.ok(script.includes(hash(helper)));
  assert.match(script, /--verify 145/);
});
