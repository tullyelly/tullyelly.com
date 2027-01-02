import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { buildSync } from "esbuild";
import {
  configuration,
  proofSql,
} from "../scripts/automation/verify-login-144";

test("144 diagnostic uses only the reviewed read-only catalog query", () => {
  assert.match(proofSql, /^SELECT current_database/);
  assert.match(proofSql, /transaction_read_only/);
  assert.match(proofSql, /rolvaliduntil=\$3/);
  assert.match(proofSql, /has_function_privilege/);
  assert.doesNotMatch(proofSql, /;|_save_v1\(|_commit_v1\(/);
});

test("reject active policy, stale routing and swapped identity before connecting", () => {
  const target = "collections-prod";
  const disabled = { domain: target, enabled: false, operations: [] };
  const secret = {
    host: "wrong.neon.tech",
    port: 5432,
    user: "collections_runtime_prod",
    password: "0".repeat(64),
    database: "tullyelly_db",
  };
  assert.throws(() => configuration(target, disabled, secret), /STOP/);
  assert.throws(() =>
    configuration(target, { ...disabled, enabled: true }, secret),
  );
  assert.throws(() =>
    configuration(
      target,
      { ...disabled, operations: ["card.trade.save.v1"] },
      secret,
    ),
  );
  assert.throws(() =>
    configuration(target, disabled, {
      ...secret,
      user: "experiences_runtime_prod",
    }),
  );
  assert.throws(() => configuration("collections-dev", disabled, secret));
});

test("owner bundle and bootstrap match both frozen digests", () => {
  const bundle = buildSync({
    entryPoints: ["scripts/automation/verify-login-144.ts"],
    bundle: true,
    platform: "node",
    format: "cjs",
    write: false,
  }).outputFiles[0].contents;
  const helper = readFileSync(
    "deployment/experiences/verify-closed.py",
    "utf8",
  ).trimEnd();
  const launcher = readFileSync("deployment/experiences/verify-144.sh", "utf8");
  const hash = (data: string | Uint8Array) =>
    createHash("sha256").update(data).digest("hex");
  assert.ok(helper.includes(hash(bundle)));
  assert.ok(launcher.includes(hash(helper)));
  assert.match(helper, /user=u.pw_uid, group=u.pw_gid, extra_groups=\[\]/);
});
