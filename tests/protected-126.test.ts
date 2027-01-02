import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { installedProfile } from "../scripts/automation/profiles";
import { routinePolicies } from "../scripts/automation/sql-source";
const read = (p: string) => readFileSync(p, "utf8").replaceAll("\r\n", "\n");
const meta = JSON.parse(read("db/operations/126_record_applied.json"));
const sql = read(meta.canonicalPath),
  assertions = read(meta.assertionsPath),
  ledger = read(meta.ledgerPath);
const digest = (s: string) => createHash("sha256").update(s).digest("hex");
const pins = JSON.parse(read("deployment/bricks/definer-pins-126.json"));
const old = JSON.parse(read("deployment/bricks/definer-pins.json")).production;
const host = read("deployment/bricks/review126.py");
test("126 checks both complete surfaces and preserves both existing operations", () => {
  assert.equal(digest(sql), meta.canonicalSha256);
  assert.equal(digest(ledger), meta.ledgerSha256);
  assert.equal(digest(assertions), meta.assertionsSha256);
  for (const s of [sql, ledger]) {
    assert.ok(s.includes(assertions.trim()));
    assert.ok(s.includes(digest(read("db/migrations/125_lcs_audit_gate.sql"))));
  }
  assert.doesNotMatch(ledger, /CREATE OR REPLACE|^GRANT |^REVOKE /m);
  assert.equal(sql.match(/^CREATE OR REPLACE FUNCTION /gm)?.length, 2);
  assert.equal(sql.match(/^GRANT /gm)?.length, 2);
  assert.equal(sql.match(/^REVOKE /gm)?.length, 2);
  assert.doesNotMatch(
    sql,
    /^(?:ALTER |DROP |UPDATE |INSERT INTO |DELETE FROM )/im,
  );
  assert.ok(sql.includes("126 existing operation changed"));
  assert.notEqual(pins.development, pins.production);
  for (const pin of [pins.development, pins.production])
    assert.ok(host.includes(pin));
});
for (const domain of ["bricks", "cardattack"] as const)
  test(domain + " changes only the environment-bound comparison", () => {
    const profile = installedProfile(domain);
    assert.equal(profile.migrations.at(-1), meta.canonicalPath);
    const source = profile.migrations.slice(0, -1).map(read).join("\n");
    const before = routinePolicies(source, domain),
      after = routinePolicies(source + "\n" + sql, domain);
    assert.equal(after.length, profile.routines);
    const fn =
      "FUNCTION " + profile.privateSchema + ".issues_v1(p_login name) RETURNS";
    const body = (s: string) => s.slice(s.lastIndexOf(fn)).split("$issues$")[1];
    const expected = `(CASE current_setting('neon.branch_id',true)
 WHEN 'br-crimson-fog-ae22ws22' THEN '${pins.development}'
 WHEN 'br-withered-snow-aea0yck6' THEN '${pins.production}' END)`;
    assert.equal(body(sql), body(source).replace("'" + old + "'", expected));
    for (const [i, item] of after.entries()) {
      for (const key of ["bodySha", "bodyCrlfSha"] as const) {
        assert.ok(sql.includes(before[i][key]));
        assert.ok(assertions.includes(item[key]));
        if (item.name === "issues_v1") assert.ok(host.includes(item[key]));
        else assert.equal(before[i][key], item[key]);
      }
    }
  });
