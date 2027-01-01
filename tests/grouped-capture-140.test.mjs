import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
const canonical = "db/migrations/140_grouped_capture.sql";
const assertions = "db/operations/140_assertions.sql";
const sql = readFileSync(canonical, "utf8"),
  effects = readFileSync(assertions, "utf8");
const run = (...args) =>
  execFileSync("python3", ["scripts/grouped-capture-140.py", ...args], {
    encoding: "utf8",
    stdio: "pipe",
  });
test("frozen generated capture and separate manual ledger reproduce", () => {
  assert.equal(run(), "");
  execFileSync(process.execPath, [
    "scripts/manual-migration.mjs",
    "check",
    canonical,
    assertions,
    "db/operations/140_record_applied.sql",
  ]);
  assert.throws(() => run("--override"));
});
test("the inspection emits one read-only query and checks every operator assertion", () => {
  for (const flag of ["--before", "--after"]) {
    const query = run(flag);
    assert.match(query, /^WITH checks/);
    assert.doesNotMatch(
      query
        .trim()
        .slice(0, -1)
        .replace(/^\s*--.*$/gm, "")
        .replace(/'([^']|'')*'/g, ""),
      /;|\b(ALTER|INSERT|UPDATE|DELETE|TRUNCATE|CALL|DO|COPY|DROP|GRANT|REVOKE)\b/i,
    );
    assert.ok(query.includes("139_experience_catchup.sql"));
    if (flag === "--after") {
      assert.doesNotMatch(query, /current_user::regrole/);
      assert.match(query, /relowner<>'tullyelly_admin'::regrole/);
      assert.match(query, /nspowner<>'tullyelly_admin'::regrole/);
      assert.ok(query.includes(createHash("sha256").update(sql).digest("hex")));
      assert.match(query, /principal_id IS NULL/);
      assert.match(query, /has_function_privilege/);
    }
  }
});
test("new roles cannot log in or inherit, no runtime grants and no alteration of pilot routines", () => {
  const roles = [...sql.matchAll(/^\s*CREATE ROLE (\w+) (.*);$/gm)];
  assert.equal(roles.length, 9);
  for (const [, role, flags] of roles) {
    assert.match(
      flags,
      /^NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS/,
    );
    if (role.endsWith("_owner")) {
      assert.ok(
        sql.includes(
          "REVOKE " +
            role +
            " FROM tullyelly_admin GRANTED BY tullyelly_admin;",
        ),
      );
      assert.ok(
        sql.includes(
          "REVOKE ALL ON SCHEMA " +
            role.split("_")[0] +
            "_api FROM " +
            role +
            ";",
        ),
      );
    }
  }
  assert.doesNotMatch(
    sql,
    /^\s*(?:ALTER ROLE|GRANT .*runtime|CREATE OR REPLACE|GRANT EXECUTE|GRANT .*dojo\.|UPDATE |DELETE FROM )/im,
  );
  assert.doesNotMatch(sql, /^CREATE FUNCTION experiences_api\.(postal|lcs)_/m);
});
test("seven four-method APIs use pinned bodies, guards, exact receipt and fact checks", () => {
  const bodies = [
    ...sql.matchAll(
      /^CREATE FUNCTION ([\w.]+)\(.*?\nLANGUAGE plpgsql SECURITY (\w+) SET search_path=pg_catalog,pg_temp AS \$body\$([\s\S]*?)\$body\$;/gm,
    ),
  ];
  assert.equal(bodies.length, 31);
  for (const [, name, security, body] of bodies) {
    for (const version of [body, body.replaceAll("\n", "\r\n")])
      assert.ok(
        effects.includes(createHash("sha256").update(version).digest("hex")),
      );
    assert.ok(sql.includes("REVOKE ALL ON FUNCTION " + name + "("));
    if (name.includes("_private.")) {
      assert.equal(security, "INVOKER");
      continue;
    }
    assert.equal(security, "DEFINER");
    const [, group, key, method] = name.match(
      /^(experiences|collections)_api\.(\w+)_(save|ready|read|commit)_v1$/,
    );
    const op =
      (group === "collections" ? "card" : "experience") +
      "." +
      key +
      ".save.v1";
    assert.ok(
      body.includes(
        group +
          "_private.result_guard_v1('" +
          op +
          "'," +
          ["save", "commit"].includes(method) +
          ")",
      ),
    );
    if (method === "save") {
      assert.ok(body.includes("dojo.xp_" + key + "_save_v1(p_id,p,p_hash)"));
      assert.ok(body.includes("x.verified AND x.receipt=result"));
      assert.match(body, /IF NOT replay THEN\s+INSERT INTO/);
    }
    if (method === "read" || method === "commit") {
      assert.ok(body.includes("dojo.xp_" + key + "_receipt"));
      assert.ok(body.includes("a.caller=session_user"));
      assert.ok(body.includes("a.result_id::text"));
    }
  }
});
