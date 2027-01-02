import { test } from "@jest/globals";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { prepare } from "./manual-migration.mjs";

const file = "db/migrations/151_infinity_stone.sql";
const ddl = readFileSync(file, "utf8");
test("offline registry package and development boundary", () => {
  prepare(
    file,
    "db/operations/151_assertions.sql",
    "db/operations/151_record_applied.sql",
    { check: true },
  );
  assert.match(ddl, /IS DISTINCT FROM 'br-crimson-fog-ae22ws22'/);
  assert.doesNotMatch(ddl, /\bGRANT\b|INSERT INTO/i);
  assert.match(ddl, /BEFORE INSERT OR UPDATE OR DELETE/);
  assert.match(ddl, /BEFORE TRUNCATE/);
  assert.match(ddl, /OLD.status='retired'/);
  assert.match(ddl, /NOT featured OR status='public'/);
  assert.match(ddl, /NEW.status<>'draft'/);
  assert.match(ddl, /NEW.status='draft' OR/);
});
test("mock the declared single-column uniqueness constraints", () => {
  const unique = Array.from(
    ddl.matchAll(/^(\s*\w+) text NOT NULL UNIQUE/gm),
    (m) => m[1].trim(),
  );
  assert.deepEqual(unique, ["code", "serial"]);
  const first = {
    code: "a",
    serial: "1",
    recipient_tag_id: 1,
    target_kind: "trade",
    target_ref: { id: "1152101" },
  };
  const accepts = (row) => unique.every((field) => row[field] !== first[field]);
  assert.equal(accepts({ ...first, serial: "2" }), false);
  assert.equal(accepts({ ...first, code: "b" }), false);
  assert.equal(accepts({ ...first, code: "b", serial: "2" }), true);
});
