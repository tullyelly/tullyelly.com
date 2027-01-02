import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  readFileSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
  copyFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { inspection } from "../scripts/automation/recovery-inspection.mjs";

const script = resolve("scripts/automation/recovery-inspection.mjs");
const run = (cwd, ...args) =>
  execFileSync(process.execPath, [script, ...args], {
    cwd,
    stdio: "pipe",
    encoding: "utf8",
  });
test("recovery report is one pinned read-only projection with no login probe or environment selector", () => {
  const sql = inspection();
  assert.equal(sql, run(process.cwd()).trim());
  assert.match(sql, /^WITH checks AS/);
  assert.equal(sql.match(/ IS NOT FALSE/g)?.length, 33);
  assert.doesNotMatch(
    sql.replace(/--.*$/gm, "").replace(/'([^']|'')*'/g, ""),
    /;|\b(?:UPDATE|DELETE|INSERT|ALTER|CREATE|REVOKE|GRANT|CALL|COPY|DO|LOCK|SET|pg_advisory_xact_lock|pg_stat_clear_snapshot)\b/i,
  );
  for (const key of [
    "pg_stat_activity",
    "e.expires_at=r.rolvaliduntil",
    "experiences_private.operation",
    "pg_auth_members",
    "138_clear_stop_approval.sql",
    "experiences.credential.rebind.v1",
    "experiences.credential.replacement.v1",
    "has_function_privilege(r.oid,f.oid",
    "xp_lcs_runtime_prod",
    "cleanup verified, do not replay",
    "membership_receipts",
    "stop: reconcile state",
  ])
    assert.ok(sql.includes(key), key);
  assert.throws(() => run(process.cwd(), "--production"));
});
test("changed canonical or assertions cannot generate a report", () => {
  const dir = mkdtempSync(join(tmpdir(), "inspection-"));
  try {
    const paths = [
      "db/operations/138_assertions.sql",
      "db/migrations/138_clear_stop_approval.sql",
    ];
    for (const path of paths) {
      mkdirSync(join(dir, path, ".."), { recursive: true });
      copyFileSync(path, join(dir, path));
    }
    assert.equal(run(dir).trim(), inspection());
    for (const path of paths) {
      writeFileSync(join(dir, path), "drift");
      assert.throws(() => run(dir));
      copyFileSync(path, join(dir, path));
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
test("only the sealed envelope is prompted for and the credential travels by pipe", () => {
  const read = (file) => readFileSync(file, "utf8");
  const helper = read("deployment/experiences/rebind-development.py");
  assert.doesNotMatch(
    helper,
    /secret.read|password=|--candidate|SCRAM-SHA-256/i,
  );
  assert.deepEqual(helper.match(/getpass\.getpass\(.+\)/g), [
    'getpass.getpass("Encrypted envelope (hidden): ").strip()',
  ]);
  assert.match(helper, /input=data/);
  const proof = read("scripts/automation/verify-disabled-development.ts");
  assert.doesNotMatch(proof, /--candidate|ALTER ROLE/);
  assert.match(proof, /--replacement/);
  assert.match(proof, /readFileSync\(0\)/);
  assert.match(proof, /requireGroupTls/);
  assert.match(proof, /error.code === "28P01"/);
});

test("group stop commits closed before separately clearing its single approval", () => {
  const approval = "73c92de2-d971-4938-8da8-4766e59868b7";
  for (const [id, file] of [
    [137, "group_stop_rehearsal"],
    [138, "clear_stop_approval"],
  ]) {
    const sql = readFileSync(`db/migrations/${id}_${file}.sql`, "utf8");
    const assertions = readFileSync(
      `db/operations/${id}_assertions.sql`,
      "utf8",
    );
    const stage = sql.split("DO $stage$ BEGIN")[1].split("END $stage$;")[0];
    assert.match(
      stage,
      /IF current_setting\('neon.branch_id'\)='br-crimson-fog-ae22ws22' THEN/,
    );
    assert.ok(stage.includes(approval));
    assert.equal(sql.match(/COMMIT;/g)?.length, 1);
    assert.ok(
      sql.endsWith(
        assertions.slice(assertions.indexOf("DO $profile$")) + "COMMIT;\n",
      ),
    );
    assert.match(assertions, /e.singleton AND NOT e.enabled/);
    assert.ok(assertions.includes("WU-1662:dev:136:recovery"));
    assert.equal(assertions.includes(approval), id === 137);
    if (id === 137) {
      assert.match(
        stage,
        /operation SET enabled=true[\s\S]*enrollment SET enabled=true[\s\S]*enrollment SET enabled=false/,
      );
    } else {
      assert.doesNotMatch(stage, /SET enabled=true/);
      assert.match(stage, /SET enabled=false,approval=NULL,approved_at=NULL/);
    }
  }
});

test("clock fixtures render a standalone SELECT with no live session or writer", () => {
  const sql = execFileSync(
    process.execPath,
    ["scripts/automation/rehearsal-boundaries.mjs"],
    { encoding: "utf8" },
  );
  assert.match(sql, /^WITH cases/);
  assert.match(sql, /g.expires_at>checked/);
  assert.match(sql, /o.approved_at BETWEEN g.issued_at AND opened/);
  assert.match(sql, /r.rolvaliduntil=g.expires_at/);
  assert.doesNotMatch(
    sql,
    /;|clock_timestamp|transaction_timestamp|experiences_private|experiences_api/i,
  );
});
