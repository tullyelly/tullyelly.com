import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { buildSync } from "esbuild";
import { policyFor, catalogProof } from "../scripts/automation/group-runtime";
const hash = (bytes: string | Uint8Array) =>
  createHash("sha256").update(bytes).digest("hex");
const runner = "a".repeat(64);
const policy = {
  target: "collections-prod",
  caller: 1000,
  runner,
  actor: "3139edc3-2957-4804-aabc-814070eab5d2",
  enabled: false,
  approvals: {},
  expiresAt: null,
};
const deadline = new Date(Date.now() + 3600000).toISOString();
test("empty installation allows only inspection", () => {
  const check = (p: unknown, inspect = true) =>
    policyFor(p, "collections-prod", runner, 1000, inspect, deadline);
  assert.equal(check(policy).environment, "production");
  assert.throws(() => check(policy, false));
  for (const delta of [
    { caller: 1001 },
    { runner: "b".repeat(64) },
    { target: "collections-dev" },
    { target: "experiences-prod" },
    { approvals: { other: "3139edc3-2957-4804-aabc-814070eab5d2" } },
    { enabled: true },
    { sql: "x" },
  ])
    assert.throws(() => check({ ...policy, ...delta }));
  const active = {
    ...policy,
    enabled: true,
    approvals: { "card.link.save.v1": "3139edc3-2957-4804-aabc-814070eab5d2" },
    expiresAt: deadline,
  };
  assert.throws(() => check(active));
  assert.equal(check(active, false).group, "collections");
  assert.throws(() =>
    check(
      { ...active, expiresAt: new Date(Date.now() + 7200000).toISOString() },
      false,
    ),
  );
});
test("deny catalog or native drift and ambiguous results", async () => {
  const row = {
    native: "793a79a611960fa551d8656758b301abc72585a663c1b19162a33fe9a4a6b319",
    catalog: "cd47c82754470a6386776567da18d0f4111c2cde8b980ecf4d5e33dfe3c3029f",
  };
  const proof = (rows: Record<string, unknown>[], development = true) =>
    catalogProof(
      {
        async query() {
          return { rows };
        },
        async end() {},
      },
      development,
    );
  assert.deepEqual(await proof([row]), { trusted: true });
  for (const rows of [
    [],
    [row, row],
    [{ ...row, native: "wrong" }],
    [{ ...row, catalog: "wrong" }],
  ])
    await assert.rejects(proof(rows));
  await assert.rejects(proof([row], false));
});
test("reproducible bundle, pinned stage and read-only installation", () => {
  const b = buildSync({
    entryPoints: ["scripts/automation/group-runtime.ts"],
    bundle: true,
    platform: "node",
    format: "cjs",
    write: false,
  }).outputFiles[0].contents;
  const py = readFileSync("deployment/groups/stage.py", "utf8").trimEnd();
  const sh = readFileSync("deployment/groups/stage.sh", "utf8");
  assert.ok(py.includes(hash(b)) && sh.includes(hash(py)));
  assert.match(py, /--inspect/);
  assert.doesNotMatch(py, /--save|sudoers|ALTER ROLE/);
});
test("access inspection includes current history and parity together", () => {
  const q = execFileSync(
    process.execPath,
    ["scripts/experience-launch-inspection.mjs", "--access"],
    { encoding: "utf8" },
  );
  assert.match(q, /145_group_access.sql/);
  assert.match(q, /access_ledger_ok/);
  assert.match(q, /counts\.\*/);
  assert.doesNotMatch(q, /^GRANT |^ALTER |^UPDATE |^DELETE |^INSERT /m);
});
