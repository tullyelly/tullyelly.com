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
  assert.equal(sql.match(/ IS NOT FALSE/g)?.length, 31);
  assert.doesNotMatch(
    sql.replace(/--.*$/gm, "").replace(/'([^']|'')*'/g, ""),
    /;|\b(?:UPDATE|DELETE|INSERT|ALTER|CREATE|REVOKE|GRANT|CALL|COPY|DO|LOCK|SET|pg_advisory_xact_lock|pg_stat_clear_snapshot)\b/i,
  );
  for (const key of [
    "pg_stat_activity",
    "e.expires_at=r.rolvaliduntil",
    "experiences_private.operation",
    "pg_auth_members",
    "136_experiences_dev_login.sql",
    "experiences.credential.rebind.v1",
    "excluded: no recovery",
    "stop: reconcile state",
  ])
    assert.ok(sql.includes(key), key);
  assert.throws(() => run(process.cwd(), "--production"));
});
test("changed canonical or assertions cannot generate a report", () => {
  const dir = mkdtempSync(join(tmpdir(), "inspection-"));
  try {
    const paths = [
      "db/operations/136_assertions.sql",
      "db/migrations/136_experiences_dev_login.sql",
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
