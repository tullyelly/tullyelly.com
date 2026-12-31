import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
const file = (path: string) =>
  readFileSync(path, "utf8").replaceAll("\r\n", "\n");
const meta = JSON.parse(file("db/operations/124_record_applied.json"));
const canonical = file(meta.canonicalPath),
  assertions = file(meta.assertionsPath),
  ledger = file(meta.ledgerPath);
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
test("the disabled boundary and ledger verify both DataGrip line endings", () => {
  expect(hash(canonical)).toBe(meta.canonicalSha256);
  expect(hash(assertions)).toBe(meta.assertionsSha256);
  expect(hash(ledger)).toBe(meta.ledgerSha256);
  const bodies = canonical.split("$body$").filter((_, i) => i % 2);
  expect(bodies).toHaveLength(3);
  for (const body of bodies)
    for (const s of [ledger, canonical]) {
      expect(s).toContain(hash(body));
      expect(s).toContain(hash(body.replaceAll("\n", "\r\n")));
      expect(s).not.toContain(hash(body + " "));
    }
  expect(ledger).not.toMatch(/CREATE ROLE|GRANT EXECUTE|CREATE FUNCTION/);
  expect(ledger).toContain(assertions.trim());
});
test("no enrollment, direct runtime grants or production bypass", () => {
  expect(canonical.match(/CREATE ROLE .* NOLOGIN NOINHERIT/g)).toHaveLength(2);
  expect(canonical).toContain("CHECK(NOT enabled AND expires_at IS NULL)");
  expect(canonical).toContain("session_user<>'xp_lcs_runtime_dev'");
  expect(canonical).toContain("IS DISTINCT FROM 'br-crimson-fog-ae22ws22'");
  expect(
    canonical.match(/PERFORM xp_lcs_private.authorize_v1\(\)/g),
  ).toHaveLength(3);
  expect(canonical).not.toMatch(
    /ALTER ROLE|PASSWORD|GRANT .* ON dojo\..* TO (?!xp_lcs_owner)|GRANT .* TO PUBLIC/i,
  );
  expect(
    canonical.match(/REVOKE ALL ON FUNCTION .* FROM PUBLIC/g),
  ).toHaveLength(3);
  expect(canonical).toContain("r.caller=session_user");
});
test("the ledger pins exactly the table and column grants emitted by the migration", () => {
  const grants: string[] = [];
  for (const [, privileges, table] of canonical.matchAll(
    /^GRANT (.+) ON dojo\.(xp_\w+) TO xp_lcs_owner;/gm,
  )) {
    for (const [, priv, cols] of privileges.matchAll(
      /(SELECT|INSERT|UPDATE)(?:\(([^)]+)\))?/g,
    ))
      for (const col of (cols ?? "").split(","))
        grants.push(table + "." + col + ":" + priv);
  }
  const expected = Array.from(
    assertions.matchAll(/'(xp_[a-z_]+\.[a-z_]*:(?:INSERT|UPDATE|SELECT))'/g),
    (m) => m[1],
  );
  expect(grants.length).toBeGreaterThan(30);
  expect(grants.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))).toEqual(expected);
});
test("124 checks the exact 114 source digests before and after setup and in the ledger", () => {
  const source = file("db/migrations/114_xp_lcs_save_v1.sql");
  const body = source.split("$save$")[1];
  const expected = [hash(body), hash(body.replaceAll("\n", "\r\n"))];
  for (const sql of [canonical, assertions, ledger]) {
    const matches = [
      ...sql.matchAll(
        /oid='dojo\.xp_lcs_save_v1\(uuid,jsonb,text\)'::regprocedure\s+AND proowner=[^;]+?encode\(sha256\(convert_to\(prosrc,'UTF8'\)\),'hex'\) IN \(([^)]+)\)/g,
      ),
    ];
    expect(matches).toHaveLength(sql === canonical ? 2 : 1);
    for (const match of matches)
      expect(match[1].match(/[a-f0-9]+/g)).toEqual(expected);
    expect(sql).toContain(hash(source));
    for (const [, digest] of sql.matchAll(/'([a-f0-9]{40,})'/g))
      expect(digest).toHaveLength(64);
  }
});
