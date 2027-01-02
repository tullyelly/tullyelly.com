import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  mkdtempSync,
  mkdirSync,
  readFileSync,
  copyFileSync,
  readdirSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { prepare } from "../scripts/manual-migration.mjs";

test("render a fixed SELECT, never accept an environment or SQL override", () => {
  const run = (...flags) =>
    execFileSync(
      process.execPath,
      ["--import", "tsx", "scripts/automation/writer-health.ts", ...flags],
      { encoding: "utf8", stdio: "pipe" },
    );
  for (const flags of [
    [],
    ["--before"],
    ["--staged"],
    ["--login"],
    ["--access"],
    ["--access", "--renewals"],
    ["--login", "--renewals"],
    ["--staged", "--renewals"],
    ["--renewals"],
    ["--before", "--renewals"],
  ]) {
    const sql = run(...flags);
    assert.match(sql, /^WITH target AS/);
    assert.doesNotMatch(
      sql.replace(/'([^']|'')*'/g, ""),
      /;|\b(INSERT|UPDATE|DELETE|ALTER|DROP|TRUNCATE|CALL|DO|SET|COPY|CREATE ROLE)\b/i,
    );
    assert.doesNotMatch(sql, /password|secret\.json|postgres(ql)?:\/\//i);
    assert.match(sql, /copied controls, excluded/);
    assert.match(sql, /stop: copied Experiences binding/);
    assert.match(sql, /stop: unexpected binding/);
    assert.match(sql, /stop: drain sessions/);
    assert.doesNotMatch(sql, /END::regrole client/);
    if (!flags.includes("--before")) {
      assert.match(sql, /r.oid IS NOT NULL/);
      assert.match(
        sql,
        /issued_at IS NULL AND e.expires_at IS NULL AND NOT r.rolcanlogin/,
      );
    }
    assert.equal(
      sql.includes("LEFT JOIN experiences_private.enrollment"),
      !flags.includes("--before"),
    );
    assert.equal(
      sql.includes("No action needed"),
      flags.includes("--renewals"),
    );
    assert.match(sql, /interval '720 hours'/);
    if (flags.includes("--renewals"))
      assert.match(sql, /jsonb_agg\(DISTINCT jsonb_build_object\('group',team/);
  }
  assert.throws(() => run("--production"));
  assert.throws(() => run("SELECT 1"));
});

test("prepare an approval-specific stop in an empty fixture and independently check the pair", () => {
  const root = mkdtempSync(join(tmpdir(), "group-stop-"));
  try {
    for (const sub of ["db/migrations", "db/operations"])
      mkdirSync(join(root, sub), { recursive: true });
    const predecessor = "db/migrations/130_experiences_group.sql";
    copyFileSync(predecessor, join(root, predecessor));
    const run = (stamp) =>
      execFileSync(
        process.execPath,
        [resolve("scripts/automation/prepare-lcs-stop.mjs"), stamp],
        { cwd: root, stdio: "pipe" },
      );
    assert.throws(() => run("2027-01-01"));
    assert.throws(() => run("2027-01-01T00:00:00.000000Z' OR true"));
    assert.deepEqual(readdirSync(join(root, "db/operations")), []);
    const time = "2027-01-01T00:00:00.000007Z";
    run(time);
    const paths = [
      "db/migrations/131_disable_lcs.sql",
      "db/operations/131_assertions.sql",
      "db/operations/131_record_applied.sql",
    ];
    const [sql, , ledger] = paths.map((p) =>
      readFileSync(join(root, p), "utf8"),
    );
    assert.match(
      sql,
      /UPDATE experiences_private\.operation SET enabled=false,approval=NULL,approved_at=NULL/,
    );
    assert.ok(
      sql.includes(
        "WHERE operation='card.lcs.save.v1' AND enabled AND approved_at='" +
          time +
          "'::timestamptz",
      ),
    );
    assert.match(sql, /br-crimson-fog-ae22ws22/);
    assert.doesNotMatch(
      sql,
      /postal|ALTER ROLE|UPDATE experiences_private\.enrollment|br-withered-snow/,
    );
    assert.doesNotMatch(ledger, /UPDATE experiences_private/);
    const here = process.cwd();
    try {
      process.chdir(root);
      prepare(...paths, { check: true });
    } finally {
      process.chdir(here);
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
