import { Socket } from "node:net";
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { TLSSocket } from "node:tls";
import {
  experiencesCandidate,
  requireDevelopmentPolicy,
  installedProfile,
} from "../scripts/automation/profiles";
import {
  requireGroupTls,
  experiencesDevelopmentConnection,
  strictConnection,
} from "../scripts/automation/security";
import { experiencesEnvelope } from "../scripts/automation/experiences-development";

const policy = {
  environment: "development",
  developmentProofEnabled: true,
  actorId: "3139edc3-2957-4804-aabc-814070eab5d2",
  expiresAt: new Date(Date.now() + 60000).toISOString(),
};
test("isolated development identity and finite owner permission", () => {
  assert.throws(() => installedProfile("experiences-dev"));
  for (const d of ["bricks", "cardattack"])
    for (const key of ["config", "secret", "service", "audit"] as const)
      assert.notEqual(experiencesCandidate[key], installedProfile(d)[key]);
  requireDevelopmentPolicy(policy);
  for (const change of [
    { environment: "production" },
    { developmentProofEnabled: false },
    { actorId: randomUUID() },
    { expiresAt: "bad" },
    { expiresAt: new Date(0).toISOString() },
    { expiresAt: new Date(Date.now() + 91 * 86400000).toISOString() },
  ])
    assert.throws(() => requireDevelopmentPolicy({ ...policy, ...change }));
});
test("pinned TLS target, isolated login and no connection overrides", () => {
  const secret = {
    host: "fixture.neon.tech",
    database: "tullyelly_db",
    port: 5432,
    user: "experiences_runtime_dev",
    password: "x".repeat(20),
  };
  const pins = [createHash("sha256").update(secret.host).digest("hex")];
  const config = experiencesDevelopmentConnection(secret, pins);
  assert.equal(config.enableChannelBinding, true);
  assert.deepEqual(config.ssl, {
    rejectUnauthorized: true,
    servername: secret.host,
    minVersion: "TLSv1.2",
  });
  for (const change of [
    { user: "xp_lcs_runtime_dev" },
    { user: "collections_runtime_dev" },
    { user: "experiences_runtime_prod" },
    { user: "bricks_runtime_dev" },
    { host: "other.neon.tech" },
    { ssl: false },
    { connectionString: "override" },
  ])
    assert.throws(() =>
      experiencesDevelopmentConnection({ ...secret, ...change }, pins),
    );
  assert.throws(() => strictConnection(secret, "development", pins));
  assert.throws(() => requireGroupTls({ encrypted: true, authorized: true }));
  const stream = new TLSSocket(new Socket());
  try {
    assert.throws(() => requireGroupTls(stream));
  } finally {
    stream.destroy();
  }
});
test("only the grouped save envelopes cross the boundary", () => {
  for (const raw of [
    { operation: "health.v1", sql: "select" },
    { operation: "bricks.save.v1" },
    { operation: "card.lcs.save.v1", input: {} },
  ])
    assert.equal(experiencesEnvelope.safeParse(raw).success, false);
  const request = {
    operation: "card.lcs.save.v1",
    requestId: randomUUID(),
    input: { on: "2026-12-28", stop: 1, subject: randomUUID(), venue: "hobby" },
  };
  assert.deepEqual(experiencesEnvelope.parse(request), request);
  assert.equal(
    experiencesEnvelope.safeParse({ ...request, actorId: randomUUID() })
      .success,
    false,
  );
});
import { readFileSync } from "node:fs";
import {
  groupInspection,
  inspectGroup,
} from "../scripts/automation/group-inspect";
import {
  pilotSql,
  requireApproval,
  type Pilot,
} from "../scripts/automation/writer-groups";
import { experiencesCatalog } from "../scripts/automation/experiences-catalog";
import { executeExperiences } from "../scripts/automation/experiences-development";
import type {
  DatabaseSession,
  ProtectedContext,
} from "../scripts/automation/engine";

test("one enrollment, two approvals, independent stops, rotation and replay (mock sessions)", async () => {
  const lcs = "card.lcs.save.v1",
    postal = "experience.postal.save.v1";
  const original = { [lcs]: randomUUID(), [postal]: randomUUID() };
  const live: Partial<Record<Pilot, string>> = { ...original };
  let host: Record<Pilot, string> = { ...original },
    enabled = true,
    trusted = true;
  const receipts = new Map<string, Record<string, unknown>>();
  let saves = 0,
    opens = 0;
  const db: DatabaseSession = {
    async end() {},
    async query(sql, args) {
      if (sql === groupInspection) return { rows: [{ trusted }] };
      for (const key of [lcs, postal] as const) {
        const statements = pilotSql[key];
        if (!Object.values<string>(statements).includes(sql)) continue;
        if (!enabled || !live[key]) throw Error("DB_DISABLED");
        if (sql === statements.ready)
          return { rows: [{ approval: live[key] }] };
        const id = String(args?.[0]),
          prior = receipts.get(id);
        if (sql === statements.commit)
          return { rows: [{ allowed: prior?.fingerprint === args?.[1] }] };
        if (sql === statements.read)
          return { rows: [{ receipt: prior ?? null, verified: !!prior }] };
        if (prior && prior.fingerprint !== args?.[2]) throw Error("CONFLICT");
        if (!prior) {
          saves++;
          receipts.set(id, {
            ok: true,
            requestId: id,
            id: randomUUID(),
            lot: null,
            on: "2026-12-28",
            outcome: "saved",
            fingerprint: args?.[2],
          });
        }
        return { rows: [{ result: receipts.get(id) }] };
      }
      if (!/^(BEGIN|COMMIT|ROLLBACK|SET LOCAL)/.test(sql))
        throw Error("UNKNOWN_STATEMENT");
      return { rows: [] };
    },
  };
  const run = (operation: Pilot, requestId = randomUUID()) => {
    const snapshot = { ...host };
    const context: ProtectedContext = {
      development: true,
      open: async () => {
        opens++;
        return { ...db };
      },
      audit() {},
      async checkArtifact() {},
      async authorize() {
        requireApproval(operation, snapshot, host);
      },
      inspect: (session) =>
        inspectGroup(
          session,
          operation,
          requireApproval(operation, snapshot, host),
        ),
    };
    return executeExperiences(context, {
      operation,
      requestId,
      input: {
        on: "2026-12-28",
        stop: 1,
        subject: "1d19f93a-09c7-46de-86bb-c399f0303a79",
        ...(operation === lcs
          ? { venue: "hobby" }
          : { state: "WI", citySlug: "menasha" }),
      },
    });
  };
  const id = randomUUID();
  const first = await run(lcs, id);
  assert.ok(opens >= 2);
  assert.deepEqual((await run(lcs, id)).receipt, first.receipt);
  assert.equal(saves, 1);
  delete live[lcs];
  await assert.rejects(db.query(pilotSql[lcs].save), /DB_DISABLED/);
  await assert.rejects(run(lcs));
  await run(postal);
  assert.equal(saves, 2);
  enabled = false;
  await assert.rejects(run(postal));
  enabled = true;
  live[postal] = randomUUID();
  await assert.rejects(run(postal));
  host = { ...host, [postal]: live[postal] };
  assert.throws(() => requireApproval(postal, original, host));
  await run(postal);
  trusted = false;
  await assert.rejects(run(postal));
  assert.throws(() => requireApproval("card.trade.save.v1", original, host));
  assert.throws(() =>
    requireApproval(lcs, original, { [postal]: host[postal] }),
  );
  assert.equal(saves, 3);
});
test("catalog pins and database gates cover both pilots", () => {
  const sql = readFileSync("db/migrations/130_experiences_group.sql", "utf8");
  const repair = readFileSync(
    "db/migrations/132_experiences_session_guard.sql",
    "utf8",
  );
  assert.ok(repair.includes(experiencesCatalog));
  const changes = repair.slice(
    repair.indexOf("CREATE OR REPLACE FUNCTION"),
    repair.lastIndexOf("DO $fresh$"),
  );
  assert.ok(changes.includes("PERFORM pg_stat_clear_snapshot()"));
  assert.ok(changes.includes("s.usesysid=r.oid"));
  assert.ok(
    changes.includes(
      "o.approved_at BETWEEN g.issued_at AND transaction_timestamp()",
    ),
  );
  assert.doesNotMatch(
    changes,
    /s\.backend_start|GRANT |ALTER ROLE|UPDATE experiences_private/,
  );
  const original = readFileSync("db/operations/130_assertions.sql", "utf8");
  assert.ok(
    readFileSync("db/operations/132_assertions.sql", "utf8").includes(
      experiencesCatalog,
    ),
  );
  for (const match of sql.matchAll(
    /CREATE FUNCTION experiences_.*\nLANGUAGE .* AS \$body\$([\s\S]*?)\$body\$;/g,
  )) {
    assert.ok(
      original.includes(createHash("sha256").update(match[1]).digest("hex")),
    );
  }
  for (const op of Object.keys(pilotSql)) {
    assert.equal(
      sql.split("experiences_private.guard_v1('" + op + "'").length - 1,
      5,
    );
  }
  for (const check of [
    "g.enabled",
    "o.enabled",
    "g.expires_at>clock_timestamp()",
    "r.rolvaliduntil=g.expires_at",
    "g.login=session_user",
    "FROM pg_stat_activity",
    "FOR SHARE",
    "transaction_isolation",
    "IS DISTINCT FROM 'br-crimson-fog-ae22ws22'",
  ])
    assert.ok(sql.includes(check));
  assert.doesNotMatch(
    sql,
    /GRANT EXECUTE ON ALL|GRANT .* ON dojo\..* TO experiences_runtime/,
  );
});

test("post-repair guard pins exactly match the two reviewed replacements", () => {
  const sql = readFileSync(
    "db/migrations/132_experiences_session_guard.sql",
    "utf8",
  );
  const bodies = [
    ...sql.matchAll(
      /CREATE OR REPLACE FUNCTION experiences_private\..*\nLANGUAGE .* AS \$body\$([\s\S]*?)\$body\$;/g,
    ),
  ];
  assert.equal(bodies.length, 2);
  for (const [, body] of bodies)
    for (const nl of ["\n", "\r\n"])
      assert.ok(
        experiencesCatalog.includes(
          createHash("sha256").update(body.replaceAll("\n", nl)).digest("hex"),
        ),
      );
});
