import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
const path = "db/migrations/141_group_owner_rights.sql";
const sql = readFileSync(path, "utf8");
const methods = JSON.parse(
  readFileSync("db/diagnostics/experiences/launch-writers.json", "utf8"),
).saves;
const grants = sql
  .split("DO $grant$ BEGIN")[1]
  .split("END $grant$;")[0]
  .trim()
  .split("\n")
  .filter((x) => x && !x.startsWith("--"));
const inspect = (flag) =>
  execFileSync("python3", ["scripts/group-owner-rights-141.py", flag], {
    encoding: "utf8",
    stdio: "pipe",
  });
test("frozen owner rights and ledger remain independently reproducible", () => {
  execFileSync(process.execPath, [
    "scripts/manual-migration.mjs",
    "check",
    path,
    "db/operations/141_assertions.sql",
    "db/operations/141_record_applied.sql",
  ]);
  for (const flag of ["--before", "--after"]) {
    const query = inspect(flag);
    assert.match(query, /^WITH checks/);
    assert.doesNotMatch(
      query
        .trim()
        .slice(0, -1)
        .replace(/^\s*--.*$/gm, "")
        .replace(/'([^']|'')*'/g, ""),
      /;|\b(ALTER|DROP|INSERT|UPDATE|DELETE|COPY|GRANT|REVOKE|TRUNCATE|CALL|DO)\b/i,
    );
    assert.doesNotMatch(query, /current_user::regrole/);
    assert.match(query, /141_group_owner_rights.sql/);
  }
  assert.throws(() => inspect("--apply"));
});
test("no login, membership, activation or broad table grants", () => {
  assert.equal(grants.length, 217);
  assert.equal(new Set(grants).size, grants.length);
  assert.doesNotMatch(
    sql,
    /^\s*(?:ALTER ROLE|CREATE ROLE|REVOKE |UPDATE |DELETE |INSERT |SET ROLE)/im,
  );
  const rows = new Set();
  for (const line of grants) {
    const match = line.match(
      /^GRANT (SELECT|INSERT|UPDATE|EXECUTE|USAGE)(?:\(([a-z_,]+)\))? ON (SCHEMA|TABLE|FUNCTION|SEQUENCE) ([\w.(),]+) TO ((?:experiences|collections)_\w+_owner);$/,
    );
    assert.ok(match, line);
    const [, mode, cols, kind, target, owner] = match;
    const [group, op] = owner.split("_");
    assert.ok(methods["xp_" + op + "_save_v1"]);
    if (kind === "TABLE") assert.ok(cols);
    if (kind === "FUNCTION")
      assert.ok(
        [
          group + "_private.result_guard_v1(text,boolean)",
          "dojo.xp_" + op + "_save_v1(uuid,jsonb,text)",
        ].includes(target),
      );
    if (kind === "SCHEMA")
      assert.ok(["dojo", group + "_api", group + "_private"].includes(target));
    if (kind === "SEQUENCE")
      assert.equal(
        line,
        "GRANT USAGE ON SEQUENCE dojo.set_collector_snapshot_id_seq TO collections_sets_owner;",
      );
    if (mode === "UPDATE" && cols.includes(","))
      assert.equal(
        line,
        "GRANT UPDATE(cards_owned,updated_at,updated_by) ON TABLE dojo.set_collector_snapshot TO collections_sets_owner;",
      );
    for (const col of cols?.split(",") ?? ["-"])
      rows.add([mode, target, owner, col].join("/"));
  }
  assert.equal(rows.size, 698);
});
test("every owner covers its underlying table references and only its own insert targets", () => {
  for (const [method, inventory] of Object.entries(methods)) {
    const op = method.split("_")[1];
    const group = ["sets", "trade", "link"].includes(op)
      ? "collections"
      : "experiences";
    const owner = group + "_" + op + "_owner";
    const scoped = grants.filter((x) => x.endsWith(" TO " + owner + ";"));
    const tables = (prefix) =>
      [
        ...new Set(
          scoped
            .filter(
              (x) => x.startsWith(prefix) && x.includes(" ON TABLE dojo."),
            )
            .map((x) => x.split(" ON TABLE dojo.")[1].split(" ")[0]),
        ),
      ].sort();
    assert.deepEqual(tables("GRANT "), inventory.references.toSorted());
    assert.deepEqual(tables("GRANT INSERT"), inventory.inserts.toSorted());
    assert.equal(scoped.filter((x) => x.startsWith("GRANT EXECUTE")).length, 2);
  }
});
