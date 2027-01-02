import { readFileSync } from "node:fs";
import { createHash, randomUUID } from "node:crypto";
import { requireLcsReady, lcsCatalog } from "../scripts/automation/lcs-gate";
import { shopCapture } from "../scripts/automation/shop";
import type {
  ProtectedContext,
  DatabaseSession,
} from "../scripts/automation/engine";

const read = (file: string) =>
  readFileSync(file, "utf8").replaceAll("\r\n", "\n");
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
const meta = JSON.parse(read("db/operations/125_record_applied.json"));
const sql = read(meta.canonicalPath);
const checks = read(meta.assertionsPath);
const ledger = read(meta.ledgerPath);
test("125 pins every exact source on disk and in the adapter", () => {
  expect(hash(sql)).toBe(meta.canonicalSha256);
  expect(hash(checks)).toBe(meta.assertionsSha256);
  expect(hash(ledger)).toBe(meta.ledgerSha256);
  expect(ledger).toContain(checks.trim());
  expect(ledger).not.toMatch(/CREATE TABLE|CREATE OR REPLACE|GRANT EXECUTE/);
  const prev = read("db/migrations/124_lcs_disabled_boundary.sql");
  for (const s of [sql, ledger]) expect(s).toContain(hash(prev));
  const bodies = sql.split("$body$").filter((_, i) => i % 2);
  expect(bodies).toHaveLength(4);
  bodies.push(
    prev.split("$body$")[1],
    read("db/migrations/114_xp_lcs_save_v1.sql").split("$save$")[1],
  );
  const current = read("db/migrations/127_lcs_enrollment_window.sql")
    .split("$body$")
    .filter((_, i) => i % 2);
  expect(current).toHaveLength(2);
  for (const [index, body] of bodies.entries())
    for (const text of [
      checks,
      ...(index === 0 || index === 4 ? [] : [lcsCatalog]),
    ]) {
      expect(text).toContain(hash(body));
      expect(text).toContain(hash(body.replaceAll("\n", "\r\n")));
      expect(text).not.toContain(hash(body + " "));
    }
});
test("127 pins the updated authorization and health checks without enrollment", () => {
  const meta = JSON.parse(read("db/operations/127_record_applied.json"));
  const migration = read(meta.canonicalPath),
    effects = read(meta.assertionsPath),
    record = read(meta.ledgerPath);
  expect(hash(migration)).toBe(meta.canonicalSha256);
  expect(hash(effects)).toBe(meta.assertionsSha256);
  expect(hash(record)).toBe(meta.ledgerSha256);
  expect(record).toContain(effects.trim());
  expect(migration).toContain(
    hash(read("db/migrations/126_protected_dependencies.sql")),
  );
  expect(migration).not.toMatch(
    /ALTER ROLE|CREATE ROLE|UPDATE xp_lcs_private.control|GRANT .* TO PUBLIC/i,
  );
  expect(migration).toContain(
    "IF current_setting('neon.branch_id')='br-crimson-fog-ae22ws22' THEN\n  ALTER TABLE xp_lcs_private.control DROP CONSTRAINT",
  );
  expect(effects).toContain("runtime='xp_lcs_runtime_prod'");
  for (const body of migration.split("$body$").filter((_, i) => i % 2)) {
    expect(body).toContain("enrolled_at<=clock_timestamp()");
    expect(body).toContain("interval '2160 hours'");
    for (const version of [body, body.replaceAll("\n", "\r\n")]) {
      expect(lcsCatalog).toContain(hash(version));
      expect(effects).toContain(hash(version));
    }
  }
});
test("one private audit row under the same request lock and no enrollment", () => {
  expect(sql).not.toMatch(
    /ALTER ROLE|CREATE ROLE|DROP CONSTRAINT|UPDATE xp_lcs_private.control|GRANT .* TO PUBLIC/i,
  );
  expect(sql).toContain(
    "request_id uuid PRIMARY KEY REFERENCES dojo.xp_lcs_receipt",
  );
  const body = sql.split("$body$")[5];
  expect(body.indexOf("pg_advisory_xact_lock")).toBeLessThan(
    body.indexOf("IF EXISTS(SELECT FROM dojo.xp_lcs_receipt"),
  );
  expect(body).toMatch(
    /RETURN dojo\.xp_lcs_save_v1[\s\S]+INSERT INTO xp_lcs_private.save_audit\(request_id,visit,fingerprint\)[\s\S]+PERFORM xp_lcs_api.commit_check_v1/,
  );
  expect(sql.split("$body$")[7]).toContain(
    "a.fingerprint=r.response->>'fingerprint'",
  );
  expect(sql).toContain("FOR SHARE");
  expect(sql).toContain("NOT enabled AND expires_at IS NULL");
});
const health = {
  operation: "card.lcs.save.v1",
  database: "tullyelly_db",
  branch: "br-crimson-fog-ae22ws22",
  login: "xp_lcs_runtime_dev",
  enabled: true,
  expiresAt: "2099-01-01T00:00:00Z",
};
function session(verified: boolean, change: object = {}) {
  const queries: string[] = [];
  const db: DatabaseSession = {
    end: async () => {},
    query: async (q, args) => {
      queries.push(q);
      if (q === lcsCatalog) return { rows: [{ verified }] };
      if (q.includes("health_v1"))
        return { rows: [{ result: { ...health, ...change } }] };
      if (q.startsWith("SELECT experiences_api.lcs_save_v1"))
        return {
          rows: [
            {
              result: {
                ok: true,
                outcome: "saved",
                requestId: args?.[0],
                fingerprint: args?.[2],
                id: randomUUID(),
                lot: null,
                on: "2026-12-20",
              },
            },
          ],
        };
      return { rows: [] };
    },
  };
  return { db, queries };
}
test("policy mismatch stops before health", async () => {
  const { db, queries } = session(false);
  await expect(requireLcsReady(db)).rejects.toThrow("LCS_POLICY_MISMATCH");
  expect(queries).toEqual([lcsCatalog]);
});
test.each([
  { enabled: false },
  { branch: "br-withered-snow-aea0yck6" },
  { login: "xp_lcs_runtime_prod" },
  { expiresAt: "2020-01-01T00:00:00Z" },
])("rejects a mismatched health response %j", async (change) => {
  await expect(requireLcsReady(session(true, change).db)).rejects.toThrow(
    "LCS_DISABLED",
  );
});
test("missing commit proof rolls back without retry or private notes in host audit", async () => {
  const { db, queries } = session(true);
  const audit = jest.fn();
  const context: ProtectedContext = {
    development: true,
    open: async () => db,
    inspect: async () => ({}),
    authorize: jest.fn(),
    checkArtifact: jest.fn(),
    audit,
  };
  await expect(
    shopCapture.execute(context, {
      operation: health.operation,
      requestId: randomUUID(),
      input: {
        subject: randomUUID(),
        on: "2026-12-20",
        stop: 1,
        venue: "hobby",
        notes: "private detail",
      },
    }),
  ).rejects.toThrow("GROUP_COMMIT_DENIED");
  expect(queries.at(-1)).toBe("ROLLBACK");
  expect(queries).not.toContain("COMMIT");
  expect(
    queries.filter((q) => q.startsWith("SELECT experiences_api.lcs_save_v1")),
  ).toHaveLength(1);
  expect(JSON.stringify(audit.mock.calls)).not.toContain("private detail");
});
test("development checks native privileges and the complete owner dependency set before health", () => {
  expect(lcsCatalog.match(/WITH subject AS/g)).toHaveLength(2);
  expect(lcsCatalog).toContain("has_function_privilege('xp_lcs_owner'");
  expect(lcsCatalog).toContain("WHERE n.nspname IN ('dojo','auth')");
  expect(lcsCatalog).not.toMatch(
    /bricks_routine_owner|cardattack_routine_owner|xp_lcs_runtime_prod/,
  );
  expect(lcsCatalog).toContain("a.provolatile='v'");
  expect(lcsCatalog).toContain("NOT a.proleakproof");
});

test("128 limits LOGIN to development and never enables capture or supplies credentials", () => {
  const m = JSON.parse(read("db/operations/128_record_applied.json"));
  const change = read(m.canonicalPath),
    effects = read(m.assertionsPath),
    record = read(m.ledgerPath);
  expect(hash(change)).toBe(m.canonicalSha256);
  expect(hash(effects)).toBe(m.assertionsSha256);
  expect(hash(record)).toBe(m.ledgerSha256);
  for (const file of [change, record]) {
    expect(file).toContain(
      hash(read("db/migrations/127_lcs_enrollment_window.sql")),
    );
    expect(file).toContain(effects.trim());
    expect(file).not.toMatch(
      /\b(?:UPDATE\s+xp_lcs_private|GRANT\s+\w+\s+ON|ALTER ROLE xp_lcs_runtime_prod|PASSWORD\s+['$])/i,
    );
    expect(file).toContain(
      "NOT c.enabled AND c.enrolled_at IS NULL AND c.expires_at IS NULL",
    );
    expect(file).toContain(
      "r.rolname='xp_lcs_runtime_prod' AND NOT r.rolcanlogin AND r.rolvaliduntil IS NULL",
    );
  }
  expect(record).not.toMatch(/ALTER ROLE/i);
  expect(change.match(/ALTER ROLE/gi)).toHaveLength(1);
  expect(change).toContain(
    "IF current_setting('neon.branch_id')='br-crimson-fog-ae22ws22' THEN\n  EXECUTE format('ALTER ROLE xp_lcs_runtime_dev LOGIN VALID UNTIL %L',clock_timestamp()+interval '2160 hours');\n END IF;",
  );
  expect(effects).toContain("isfinite(r.rolvaliduntil)");
  expect(effects).toContain("pg_shdepend");
  expect(effects).toContain("pg_db_role_setting");
});
test("129 has one initial development-only bootstrap and a non-replaying ledger", () => {
  const m = JSON.parse(read("db/operations/129_record_applied.json"));
  const change = read(m.canonicalPath),
    effects = read(m.assertionsPath),
    record = read(m.ledgerPath);
  expect(hash(change)).toBe(m.canonicalSha256);
  expect(hash(effects)).toBe(m.assertionsSha256);
  expect(hash(record)).toBe(m.ledgerSha256);
  for (const file of [change, record]) {
    expect(file).toContain(effects.trim());
    expect(file).toContain(hash(read("db/migrations/128_lcs_dev_login.sql")));
    expect(file).toContain(
      "NOT c.enabled AND c.enrolled_at IS NULL AND c.expires_at IS NULL",
    );
    expect(file).toContain("CASE WHEN dev THEN 1 ELSE 0 END");
    expect(file).not.toMatch(
      /rolpassword|UPDATE xp_lcs_private|ALTER ROLE xp_lcs_runtime_prod|RAISE NOTICE/i,
    );
  }
  expect(record).not.toMatch(
    /ALTER ROLE|INSERT INTO dojo.audit_log|gen_random_uuid/i,
  );
  expect(change.match(/ALTER ROLE/gi)).toHaveLength(1);
  expect(change.indexOf("129 occupied")).toBeLessThan(
    change.indexOf("ALTER ROLE"),
  );
  const block = change.split("DO $bootstrap$")[1].split("END $bootstrap$")[0];
  expect(block).toContain(
    "IF current_setting('neon.branch_id')='br-crimson-fog-ae22ws22' THEN",
  );
  expect(block).toContain("ALTER ROLE xp_lcs_runtime_dev PASSWORD %L");
  expect(block).toContain("disposable:=NULL");
  expect(block).toContain("INSERT INTO dojo.audit_log");
  expect(block).not.toMatch(/VALID UNTIL|GRANT |RETURNING|ELSE/);
});
