import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
const migration = "db/migrations/142_group_branch_binding.sql";
const assertions = "db/operations/142_assertions.sql";
const ledger = "db/operations/142_record_applied.sql";
const read = (file) => readFileSync(file, "utf8");
const sql = read(migration);
const effects = read(assertions);
const inspect = (flag) =>
  execFileSync("python3", ["scripts/group-branch-binding-142.py", flag], {
    encoding: "utf8",
    stdio: "pipe",
  });
const hash = (body) => createHash("sha256").update(body).digest("hex");

test("checks the exact prior history and emits single read-only inspections", () => {
  execFileSync(process.execPath, [
    "scripts/manual-migration.mjs",
    "check",
    migration,
    assertions,
    ledger,
  ]);
  for (const flag of ["--before", "--after"]) {
    const q = inspect(flag);
    assert.match(q, /^WITH prior AS/);
    assert.doesNotMatch(
      q
        .trim()
        .slice(0, -1)
        .replace(/^\s*--.*$/gm, "")
        .replace(/'([^']|'')*'/g, ""),
      /;|\b(INSERT|DELETE|UPDATE|COPY|ALTER|DROP|GRANT|REVOKE|CALL|TRUNCATE)\b/i,
    );
    assert.ok(
      q.includes(hash(read("db/migrations/141_group_owner_rights.sql"))),
    );
    assert.equal(q.includes(hash(sql)), flag === "--after");
    assert.ok(q.includes("prior.checks=20"));
  }
  assert.throws(() => inspect("--apply"));
});

test("temporary admin membership is paired and only pilot privileges are revoked", () => {
  const phase = sql.split("END $verify$;")[1].split("DO $verify$")[0];
  assert.equal(phase.match(/^GRANT /gm)?.length, 1);
  const roles = "experiences_lcs_owner,experiences_postal_owner";
  assert.ok(
    phase.includes(
      "GRANT " +
        roles +
        " TO tullyelly_admin WITH INHERIT TRUE, SET FALSE GRANTED BY tullyelly_admin;",
    ),
  );
  assert.ok(
    phase.includes(
      "REVOKE " + roles + " FROM tullyelly_admin GRANTED BY tullyelly_admin;",
    ),
  );
  const signatures = phase
    .split("REVOKE EXECUTE ON FUNCTION ")[1]
    .split(" FROM %I")[0];
  const calls = Array.from(
    signatures.matchAll(/experiences_api\.(\w+)\(/g),
    (m) => m[1],
  );
  assert.deepEqual(
    calls,
    ["lcs", "postal"].flatMap((op) =>
      ["commit", "read", "ready", "save"].map(
        (method) => op + "_" + method + "_v1",
      ),
    ),
  );
  assert.match(phase, /REVOKE USAGE ON SCHEMA experiences_api FROM %I/);
  assert.doesNotMatch(
    phase,
    /\b(?:PASSWORD|ALTER ROLE|CREATE ROLE|GRANT EXECUTE|INSERT INTO|DELETE FROM|UPDATE experiences_private|SECURITY DEFINER)\b/i,
  );
  assert.doesNotMatch(
    read(ledger),
    /^\s*(?:GRANT |REVOKE |ALTER TABLE|CREATE OR REPLACE|EXECUTE format)/im,
  );
  assert.ok(read(ledger).includes(effects));
});

test("both replacements reject unrecognized branches and preserve the group boundary", () => {
  const bodies = Array.from(
    sql.matchAll(/AS \$body\$([\s\S]*?)\$body\$/g),
    (m) => m[1],
  );
  assert.equal(bodies.length, 2);
  for (const body of bodies) {
    assert.ok(
      body.includes(
        "WHEN 'br-crimson-fog-ae22ws22' THEN 'experiences_runtime_dev'",
      ),
    );
    assert.ok(
      body.includes(
        "WHEN 'br-withered-snow-aea0yck6' THEN 'experiences_runtime_prod' END",
      ),
    );
    for (const version of [body, body.replaceAll("\n", "\r\n")])
      assert.ok(effects.includes(hash(version)));
  }
  const [drain, guard] = bodies;
  assert.match(drain, /expected_login IS NULL OR OLD.enabled/);
  assert.match(drain, /pg_stat_clear_snapshot\(\)/);
  assert.match(drain, /e.enabled[\s\S]*e.expires_at>clock_timestamp/);
  assert.match(guard, /session_user IS DISTINCT FROM/);
  assert.equal(guard.match(/FOR SHARE/g)?.length, 2);
  assert.match(
    guard,
    /o.approved_at BETWEEN g.issued_at AND transaction_timestamp\(\)/,
  );
  assert.match(guard, /r.rolvaliduntil=g.expires_at/);
  assert.match(guard, /IF token IS NULL THEN RAISE/);
});
