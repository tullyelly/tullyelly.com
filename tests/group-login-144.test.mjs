import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

const path = "db/migrations/144_group_login.sql";
const ledger = "db/operations/144_record_applied.sql";
const sql = readFileSync(path, "utf8");

test("144 permits only branch-local login transitions", () => {
  const changes = sql.split("DO $login$")[1].split("END $login$")[0];
  assert.deepEqual(
    [...changes.matchAll(/WHEN '([^']+)' THEN([^]*?)(?=WHEN|ELSE)/g)].map(
      ([, branch, body]) => [branch, body.trim().replace(/\s+/g, " ")],
    ),
    [
      ["br-crimson-fog-ae22ws22", "ALTER ROLE collections_runtime_dev LOGIN;"],
      [
        "br-withered-snow-aea0yck6",
        "ALTER ROLE collections_runtime_prod LOGIN; ALTER ROLE experiences_runtime_prod LOGIN;",
      ],
    ],
  );
  assert.equal((sql.match(/ALTER ROLE/g) || []).length, 3);
  assert.doesNotMatch(
    sql,
    /\bPASSWORD\b|\bVALID UNTIL\b|\bGRANT (?:USAGE|EXECUTE)|UPDATE (?:collections|experiences)_private/i,
  );
  assert.doesNotMatch(readFileSync(ledger, "utf8"), /ALTER ROLE/);
});

test("144 ledger and guarded read-only profiles remain reproducible", () => {
  execFileSync(process.execPath, [
    "scripts/manual-migration.mjs",
    "check",
    path,
    "db/operations/144_assertions.sql",
    ledger,
  ]);
  for (const flag of ["--before", "--after"]) {
    const q = execFileSync("python3", ["scripts/group-login-144.py", flag], {
      encoding: "utf8",
    });
    assert.match(q, /^WITH checked AS/);
    assert.doesNotMatch(q, /ALTER ROLE|\bCOMMIT;|\bDO \$/);
    for (const key of [
      "closed",
      "preserved",
      "packet",
      "recorded",
      "slot",
      "isolation",
      "tables",
      "methods",
    ])
      assert.ok(q.includes(key + "_ok"));
    assert.equal(q.includes("144_group_login.sql"), flag === "--after");
  }
});
