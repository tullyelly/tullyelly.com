import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
const migration = "db/migrations/145_group_access.sql";
const ledger = "db/operations/145_record_applied.sql";
const sql = readFileSync(migration, "utf8");
test("145 grants only four named methods per operation and no approval", () => {
  const block = sql.split("DO $access$")[1].split("END $access$")[0];
  const grants = [
    ...block.matchAll(
      /GRANT EXECUTE ON FUNCTION (.+?) TO %I','(\w+)_runtime_'\|\|env/g,
    ),
  ];
  assert.equal(grants.length, 2);
  for (const [group, ops] of Object.entries({
    collections: ["trade", "sets", "link"],
    experiences: ["lcs", "postal", "meal", "antique", "play", "listen"],
  })) {
    const expected = ops.flatMap((op) =>
      [
        "ready_v1()",
        "save_v1(uuid,jsonb,text)",
        "commit_v1(uuid,text)",
        "read_v1(uuid,jsonb)",
      ].map((method) => group + "_api." + op + "_" + method),
    );
    assert.equal(grants.find((g) => g[2] === group)[1], expected.join(","));
    assert.ok(
      block.includes(
        "GRANT USAGE ON SCHEMA " +
          group +
          "_api TO %I','" +
          group +
          "_runtime_'||env",
      ),
    );
  }
  const roles = sql.match(
    /^GRANT (.+) TO tullyelly_admin WITH INHERIT TRUE, SET FALSE GRANTED BY tullyelly_admin;$/m,
  )[1];
  assert.equal(roles.split(",").length, 9);
  assert.ok(
    sql.includes(
      "REVOKE " + roles + " FROM tullyelly_admin GRANTED BY tullyelly_admin;",
    ),
  );
  assert.doesNotMatch(
    sql,
    /UPDATE (collections|experiences)_private|GRANT ALL|GRANT .* ON TABLE |ALTER ROLE|WITH GRANT OPTION TO/i,
  );
  assert.doesNotMatch(
    readFileSync(ledger, "utf8"),
    /GRANT EXECUTE ON FUNCTION|GRANT USAGE ON SCHEMA|^GRANT /m,
  );
});
test("145 checks the full ACL multiset and predecessor offline", () => {
  execFileSync(process.execPath, [
    "scripts/manual-migration.mjs",
    "check",
    migration,
    "db/operations/145_assertions.sql",
    ledger,
  ]);
  for (const flag of ["--before", "--after"]) {
    const query = execFileSync(
      "python3",
      ["scripts/group-access-145.py", flag],
      { encoding: "utf8" },
    );
    assert.match(query, /^WITH clients/);
    assert.match(query, /144_group_login.sql/);
    assert.match(query, /FROM planned\)=38/);
    assert.match(query, /SELECT \* FROM observed EXCEPT ALL/);
    assert.match(query, /EXCEPT ALL SELECT \* FROM observed/);
    assert.equal(query.includes("145_group_access.sql"), flag === "--after");
    assert.doesNotMatch(
      query,
      /GRANT EXECUTE ON FUNCTION|ALTER ROLE|\bCOMMIT;/,
    );
  }
});
