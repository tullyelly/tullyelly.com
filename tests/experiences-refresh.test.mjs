import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { hash } from "../scripts/manual-migration.mjs";
const script = resolve("scripts/automation/prepare-experiences-refresh.mjs");
const read = (path) => readFileSync(path, "utf8");
const run = (cwd, ...args) =>
  execFileSync(process.execPath, [script, ...args], { cwd, stdio: "pipe" });
test("135 checks exact copied state before development-only rebinding and separately verifies effects", () => {
  run(process.cwd(), "--check", "135");
  const sql = read("db/migrations/135_reconcile_experiences.sql");
  const [pre, body, post] = sql
    .split("DO $rebind$")
    .flatMap((part) => part.split("END $rebind$;"));
  assert.match(pre, /Slot occupied/);
  for (const part of [pre, post]) {
    for (const guard of [
      "Drain Experiences sessions",
      "NOT r.rolcanlogin",
      "NOT e.enabled",
      "a.proacl IS NOT NULL",
      "pg_shdepend",
      "xp_lcs_private.control",
      "experiences_private.audit",
      "xp_postal_receipt",
      "xp_lcs_receipt",
      "approval IS NOT NULL",
      "bricks dependency mismatch",
      "cardattack dependency mismatch",
    ])
      assert.ok(part.includes(guard), guard);
  }
  assert.match(
    body,
    /IF current_setting\('neon.branch_id'\)='br-crimson-fog-ae22ws22'\s+AND EXISTS.*login='experiences_runtime_prod'.* THEN/,
  );
  assert.match(
    body,
    /NOLOGIN PASSWORD NULL;\s+ALTER ROLE experiences_runtime_prod RENAME TO experiences_runtime_dev;/,
  );
  assert.match(
    post,
    /login='experiences_runtime_prod' AND e.branch_id=current_setting/,
  );
  assert.doesNotMatch(
    body,
    /\b(CREATE|GRANT|REVOKE|INSERT|DELETE|DROP|TRUNCATE)\b|ALTER ROLE [^;]*\bLOGIN\b|enabled\s*=\s*true/i,
  );
  const ledger = read("db/operations/135_record_applied.sql");
  assert.ok(ledger.includes(hash(sql)));
  assert.ok(ledger.includes(post.replace(/COMMIT;\s*$/, "").trim()));
  assert.doesNotMatch(
    ledger,
    /ALTER ROLE|UPDATE experiences_private|RENAME TO/i,
  );
});
test("later refresh uses a fresh slot with exact prior history and refuses drift, collisions and overrides", () => {
  const root = mkdtempSync(join(tmpdir(), "refresh-"));
  try {
    for (const dir of ["db/migrations", "db/operations"])
      mkdirSync(join(root, dir), { recursive: true });
    for (const f of readdirSync("db/migrations").filter((f) =>
      /^13[0-5]_/.test(f),
    ))
      copyFileSync("db/migrations/" + f, join(root, "db/migrations", f));
    const baseline = join(root, "db/operations/134_assertions.sql");
    copyFileSync("db/operations/134_assertions.sql", baseline);
    assert.throws(() => run(root, "--production"));
    const collision = join(root, "db/operations/136_assertions.sql");
    writeFileSync(collision, "preserve");
    assert.throws(() => run(root));
    assert.equal(read(collision), "preserve");
    rmSync(collision);
    run(root);
    run(root, "--check", "136");
    const original = join(root, "db/migrations/135_reconcile_experiences.sql");
    assert.ok(
      read(join(root, "db/migrations/136_reconcile_experiences.sql")).includes(
        hash(read(original)),
      ),
    );
    writeFileSync(original, "drift");
    assert.throws(() => run(root, "--check", "136"));
    writeFileSync(baseline, "drift");
    assert.throws(() => run(root));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
