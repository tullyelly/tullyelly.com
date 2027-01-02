import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { prepare, hash } from "../scripts/manual-migration.mjs";

test("131 permits only the development LCS gate and leaves recording effect-only", () => {
  const canonical = "db/migrations/131_experiences_lcs_dev.sql",
    assertions = "db/operations/131_assertions.sql",
    ledger = "db/operations/131_record_applied.sql";
  prepare(canonical, assertions, ledger, { check: true });
  const [body, effects, record] = [canonical, assertions, ledger].map((f) =>
    readFileSync(f, "utf8"),
  );
  const [before, change, after] = body.split("$approval$");
  assert.ok(
    before.includes(
      hash(readFileSync("db/migrations/130_experiences_group.sql")),
    ),
  );
  assert.match(before, /filename LIKE '131%'/);
  assert.match(
    before,
    /WHERE NOT enabled AND approval IS NULL AND approved_at IS NULL\)<>2/,
  );
  assert.ok(after.includes(effects.slice(effects.indexOf("LOCK TABLE"))));
  assert.ok(record.includes(effects));
  assert.match(
    change,
    /IF current_setting\('neon.branch_id'\)='br-crimson-fog-ae22ws22' THEN/,
  );
  assert.match(
    change,
    /WHERE singleton AND NOT enabled AND login='experiences_runtime_dev'/,
  );
  assert.match(
    change,
    /WHERE operation='card.lcs.save.v1' AND NOT enabled AND approval IS NULL AND approved_at IS NULL/,
  );
  assert.equal(change.match(/\bUPDATE\b/g)?.length, 2);
  assert.doesNotMatch(
    change,
    /postal|production_runtime|\b(GRANT|INSERT|DELETE|ALTER|EXECUTE)\b/,
  );
  assert.doesNotMatch(
    record,
    /UPDATE experiences_private|ALTER ROLE|GRANT EXECUTE/,
  );
  for (const sql of [before, effects]) {
    assert.match(
      sql,
      /operation='experience.postal.save.v1'\s+AND NOT enabled/,
    );
    assert.match(sql, /FROM pg_stat_activity WHERE usename/);
    assert.ok(
      sql.includes(
        readFileSync("db/operations/130_assertions.sql", "utf8")
          .split("IF (WITH roles AS (")[1]
          .replace("130 unexpected", "131 unexpected"),
      ),
    );
  }
  assert.ok(effects.includes(change.match(/approval='([0-9a-f-]+)'/)[1]));
});
