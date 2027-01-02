import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const migration = "db/migrations/143_group_enrollment.sql";
const sql = readFileSync(migration, "utf8");
test("143 preserves the existing login and stages only closed groups", () => {
  const stage = sql.split("DO $stage$")[1].split("END $stage$")[0];
  assert.deepEqual(
    [...stage.matchAll(/'(\w+_runtime_\w+)'\s*,\s*'[0-9a-f]{1024,}'/g)].map(
      (m) => m[1],
    ),
    [
      "collections_runtime_dev",
      "collections_runtime_prod",
      "experiences_runtime_prod",
    ],
  );
  assert.doesNotMatch(
    stage,
    /experiences_runtime_dev|ALTER ROLE [^;]*\bLOGIN\b|\bGRANT\b|RETURNING|RAISE NOTICE/i,
  );
  for (const fragment of [
    "NOLOGIN PASSWORD %L VALID UNTIL %L",
    "auth.gen_random_bytes(32)",
    "auth.pgp_pub_encrypt",
    "2160 hours",
    "AND NOT enabled AND issued_at IS NULL",
  ])
    assert.ok(stage.includes(fragment));
  assert.match(sql, /grantee<>c.relowner/);
  assert.match(sql, /attacl IS NOT NULL/);
  assert.match(sql, /auth.pgp_key_id\(d.packet\)/);
  assert.match(sql, /log_statement'\)='none'/);
});
test("143 ledger and inspectors reproduce the reviewed files offline", () => {
  execFileSync(process.execPath, [
    "scripts/manual-migration.mjs",
    "check",
    migration,
    "db/operations/143_assertions.sql",
    "db/operations/143_record_applied.sql",
  ]);
  for (const flag of ["--before", "--after"]) {
    const q = execFileSync(
      "python3",
      ["scripts/group-enrollment-143.py", flag],
      { encoding: "utf8" },
    );
    assert.match(q, /^WITH recipients/);
    assert.match(q, /preserved_ok/);
    assert.ok(q.includes("recorded_ok") === (flag === "--after"));
    assert.doesNotMatch(
      q,
      /gen_random_bytes|ALTER ROLE|pgp_pub_encrypt|SELECT d.packet/i,
    );
  }
});
