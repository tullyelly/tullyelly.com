import { readOperationInput } from "../scripts/automation/cli-input";
import assert from "node:assert/strict";
import { test } from "node:test";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import {
  membershipSchema,
  membershipBatchSchema,
  membershipRequestId,
  cardattackEnvelopeSchema,
  verifyMemberships,
  type MembershipBatch,
} from "../lib/cardattack-memberships";
import { BricksLogError, canonicalJson } from "../lib/bricks-logging";
import { executeCardattack } from "../scripts/automation/cardattack-engine";
import {
  type ProtectedContext,
  type DatabaseSession,
} from "../scripts/automation/engine";
import { strictConnection } from "../scripts/automation/security";
import {
  planAdditions,
  resolveScope,
} from "../scripts/audit-homie-clan-relationships.mjs";
import {
  sqlRoutineBodyHashes,
  routinePolicies,
} from "../scripts/automation/sql-source";

const claim = {
  homieId: 104,
  name: "Chris Webber",
  slug: "timeout",
  clanId: 56,
  clanName: "Sacramento Kings",
  clanSlug: "light-the-beam",
  sourceTagId: 83,
  targetTagId: 676,
  basis: "played_for" as const,
  scope: "professional" as const,
  reviewedOn: "2026-12-25",
  evidenceUrl: "https://www.nba.com/news/chris-webber-players-only-nba-tv-tnt",
  participation:
    "Official NBA playing history documents six-plus seasons with Sacramento",
};
const input: MembershipBatch = { memberships: [claim] };
const envelope = (body = input) => ({
  version: 1 as const,
  operation: "cardattack.memberships.add.v1" as const,
  requestId: membershipRequestId(body),
  input: body,
});
const hash = (text: string) => createHash("sha256").update(text).digest("hex");
function fixture() {
  type State = {
    pairs: Record<string, unknown>[];
    receipts: Record<string, Record<string, unknown>>;
  };
  let state: State = { pairs: [], receipts: {} };
  let lock = Promise.resolve();
  let writes = 0;
  const queries: { sql: string; values?: unknown[] }[] = [],
    events: Record<string, unknown>[] = [];
  const fault = {
    lostReply: false,
    failedCommit: false,
    readUnavailable: false,
    revoked: false,
    disableBeforeCommit: false,
    wrongTarget: false,
    tampered: false,
    rotate: false,
    denial: false,
  };
  const context: ProtectedContext = {
    development: false,
    async authorize() {
      if (fault.revoked || (fault.disableBeforeCommit && writes))
        throw new BricksLogError("OWNER_DISABLED_OR_REVOKED");
    },
    async checkArtifact() {
      if (fault.tampered) throw new BricksLogError("ARTIFACT_TAMPERED");
    },
    async inspect() {
      if (fault.wrongTarget) throw new BricksLogError("WRONG_TARGET");
      return { issues: [] };
    },
    audit(event) {
      events.push(event);
    },
    async open() {
      if (fault.rotate) throw new Error("Private credential details");
      let pending: State | undefined;
      let release: (() => void) | undefined;
      const db: DatabaseSession = {
        async query(sql, values) {
          queries.push({ sql, values });
          if (sql === "BEGIN") {
            const prior = lock;
            lock = new Promise<void>((resolve) => {
              release = resolve;
            });
            await prior;
            pending = structuredClone(state);
          }
          if (sql.includes("memberships_add_v1")) {
            writes++;
            const id = String(values![0]),
              body = JSON.parse(String(values![1])) as MembershipBatch;
            if (fault.denial)
              return {
                rows: [
                  {
                    result: { ok: false, error: "STALE_OR_AMBIGUOUS_IDENTITY" },
                  },
                ],
              };
            const fp = hash(canonicalJson(body)),
              saved = pending!.receipts[id];
            if (saved)
              return {
                rows: [
                  {
                    result:
                      saved.fingerprint === fp
                        ? saved
                        : { ok: false, error: "REQUEST_ID_CONFLICT" },
                  },
                ],
              };
            let added = 0;
            for (const item of body.memberships)
              if (
                !pending!.pairs.some(
                  (pair) =>
                    pair.sourceTagId === item.sourceTagId &&
                    pair.targetTagId === item.targetTagId,
                )
              ) {
                pending!.pairs.push({
                  id: String(pending!.pairs.length + 700),
                  sourceTagId: item.sourceTagId,
                  targetTagId: item.targetTagId,
                  type: "member_of",
                  meta: {
                    evidence_url: item.evidenceUrl,
                    participation: item.participation,
                  },
                });
                added++;
              }
            const result = {
              ok: true,
              version: 1,
              requestId: id,
              fingerprint: fp,
              added,
              existing: body.memberships.length - added,
              pairs: structuredClone(pending!.pairs),
            };
            pending!.receipts[id] = result;
            return { rows: [{ result }] };
          }
          if (sql.includes("memberships_read_v1")) {
            if (fault.readUnavailable) throw new Error("read unavailable");
            return {
              rows: [
                {
                  result: {
                    receipt: state.receipts[String(values![0])] ?? null,
                    pairs: state.pairs,
                  },
                },
              ],
            };
          }
          if (sql === "COMMIT" && pending) {
            if (fault.failedCommit) {
              fault.failedCommit = false;
              throw new Error("commit failed");
            }
            state = pending;
            pending = undefined;
            release?.();
            release = undefined;
            if (fault.lostReply) {
              fault.lostReply = false;
              throw new Error("reply lost");
            }
          }
          if (sql === "ROLLBACK") {
            pending = undefined;
            release?.();
            release = undefined;
          }
          return { rows: [] };
        },
        async end() {
          pending = undefined;
          release?.();
          release = undefined;
        },
      };
      return db;
    },
  };
  return {
    context,
    fault,
    queries,
    events,
    state: () => state,
    writes: () => writes,
  };
}
test("strict operation boundary rejects SQL, target/actor assertions and unsupported evidence", () => {
  assert.equal(
    cardattackEnvelopeSchema.safeParse({
      ...envelope(),
      sql: "DELETE FROM dojo.tags",
    }).success,
    false,
  );
  assert.equal(
    membershipBatchSchema.safeParse({ ...input, actor: "admin" }).success,
    false,
  );
  for (const bad of [
    { ...claim, scope: "coaching" },
    { ...claim, participation: "" },
    { ...claim, evidenceUrl: "http://nba.com/a" },
    { ...claim, evidenceUrl: "https://user:password@nba.com/a" },
    { ...claim, reviewedOn: "2026-02-30" },
    { ...claim, legacySlug: "chris-webber" },
  ])
    assert.equal(membershipSchema.safeParse(bad).success, false);
  assert.equal(
    membershipBatchSchema.safeParse({ memberships: [claim, claim] }).success,
    false,
  );
  assert.equal(
    membershipBatchSchema.safeParse({ memberships: [] }).success,
    false,
  );
});
test("comic evidence requires explicit character and continuity; sports rejects those fields", () => {
  assert.equal(
    membershipSchema.safeParse({
      ...claim,
      basis: "fictional_team_member",
      scope: "comics",
    }).success,
    false,
  );
  assert.equal(
    membershipSchema.safeParse({
      ...claim,
      basis: "fictional_team_member",
      scope: "comics",
      characterIdentity: "Steve Rogers",
      continuity: "Earth-616",
    }).success,
    true,
  );
  assert.equal(
    membershipSchema.safeParse({
      ...claim,
      characterIdentity: "Steve Rogers",
      continuity: "Earth-616",
    }).success,
    false,
  );
});
test("request identity is deterministic and changes with evidence or endpoints", () => {
  assert.equal(
    membershipRequestId(input),
    membershipRequestId({ memberships: [{ ...claim }] }),
  );
  assert.notEqual(
    membershipRequestId(input),
    membershipRequestId({
      memberships: [{ ...claim, participation: "new source support" }],
    }),
  );
});
test("save, verified readback and identical replay create only one relationship and receipt", async () => {
  const f = fixture();
  const first = await executeCardattack(f.context, envelope());
  const replay = await executeCardattack(f.context, envelope());
  assert.equal(first.database, "saved");
  assert.deepEqual(first, replay);
  assert.equal(f.state().pairs.length, 1);
  assert.equal(Object.keys(f.state().receipts).length, 1);
  assert.ok(
    f.queries.some(
      (q) =>
        q.sql.includes("memberships_add_v1($1::uuid,$2::jsonb)") &&
        q.values?.[1] === JSON.stringify(input),
    ),
  );
  assert.equal(
    f.queries.some((q) => q.sql.includes(claim.participation)),
    false,
  );
});
test("concurrent identical requests serialize to one pair", async () => {
  const f = fixture();
  const results = await Promise.all([
    executeCardattack(f.context, envelope()),
    executeCardattack(f.context, envelope()),
  ]);
  assert.deepEqual(results[0], results[1]);
  assert.equal(f.state().pairs.length, 1);
});
test("conflicting request reuse is denied and a new matching request preserves existing metadata", async () => {
  const f = fixture();
  const first = await executeCardattack(f.context, envelope());
  const changed = {
    memberships: [{ ...claim, participation: "different official wording" }],
  };
  const denied = await executeCardattack(f.context, {
    ...envelope(changed),
    requestId: membershipRequestId(input),
  });
  assert.equal(denied.database, "not-saved");
  assert.equal(denied.error, "REQUEST_ID_CONFLICT");
  await executeCardattack(f.context, envelope(changed));
  assert.equal(f.state().pairs.length, 1);
  assert.deepEqual(
    (first.receipt as Record<string, unknown>).pairs,
    f.state().pairs,
  );
});
test("lost commit reply reconciles without resubmission; authoritative absence permits one retry", async () => {
  const f = fixture();
  f.fault.lostReply = true;
  assert.equal(
    (await executeCardattack(f.context, envelope())).persisted,
    true,
  );
  assert.equal(f.writes(), 1);
  const g = fixture();
  g.fault.failedCommit = true;
  assert.equal(
    (await executeCardattack(g.context, envelope())).persisted,
    true,
  );
  assert.equal(g.writes(), 2);
  assert.equal(g.state().pairs.length, 1);
});
test("uncertain commit with unavailable readback stops without blind retry", async () => {
  const f = fixture();
  f.fault.lostReply = true;
  f.fault.readUnavailable = true;
  await assert.rejects(executeCardattack(f.context, envelope()), {
    code: "COMMIT_UNCERTAIN_READ_UNAVAILABLE",
  });
  assert.equal(f.writes(), 1);
});
test("revocation before commit rolls back additions and receipt; wrong target and tamper prevent writes", async () => {
  const f = fixture();
  f.fault.disableBeforeCommit = true;
  await assert.rejects(executeCardattack(f.context, envelope()));
  assert.equal(f.state().pairs.length, 0);
  assert.deepEqual(f.state().receipts, {});
  for (const key of ["revoked", "wrongTarget", "tampered", "rotate"] as const) {
    const g = fixture();
    g.fault[key] = true;
    await assert.rejects(executeCardattack(g.context, envelope()));
    assert.equal(g.writes(), 0);
  }
});
test("stale identity denial commits no addition; production cannot run a development proof", async () => {
  const f = fixture();
  f.fault.denial = true;
  const result = await executeCardattack(f.context, envelope());
  assert.equal(result.error, "STALE_OR_AMBIGUOUS_IDENTITY");
  assert.equal(f.state().pairs.length, 0);
  await assert.rejects(
    executeCardattack(f.context, {
      version: 1,
      operation: "development.verify.v1",
    }),
    { code: "DEVELOPMENT_ONLY" },
  );
});
test("readback rejects changed, deleted or duplicated persisted pairs", () => {
  const pair = {
    id: "700",
    sourceTagId: 83,
    targetTagId: 676,
    type: "member_of",
    meta: { evidence_url: claim.evidenceUrl },
  };
  verifyMemberships({ pairs: [pair] }, { pairs: [pair] });
  for (const pairs of [
    [],
    [pair, pair],
    [{ ...pair, targetTagId: 777 }],
    [{ ...pair, meta: {} }],
  ])
    assert.throws(() => verifyMemberships({ pairs: [pair] }, { pairs }), {
      code: "SAVED_FACTS_CHANGED_RECONCILE",
    });
});
test("CardAttack credentials cannot be used as Bricks, and TLS configuration remains verified", () => {
  const host = "ep-example.us-east-2.aws.neon.tech";
  const secret = {
    host,
    port: 5432,
    database: "tullyelly_db",
    user: "cardattack_runtime_prod",
    password: "private-password-length-only",
  };
  const config = strictConnection(
    secret,
    "production",
    [hash(host)],
    "cardattack",
  );
  assert.deepEqual(config.ssl, {
    rejectUnauthorized: true,
    servername: host,
    minVersion: "TLSv1.2",
  });
  assert.throws(() => strictConnection(secret, "production", [hash(host)]));
  assert.throws(() =>
    strictConnection(
      { ...secret, user: "bricks_runtime_prod" },
      "production",
      [hash(host)],
      "cardattack",
    ),
  );
});
test("offline preview retains coverage gaps, supports exact/unique scope and holds stale evidence", () => {
  const tags = [
    {
      id: 83,
      slug: "timeout",
      href: "/cardattack/homies/timeout",
      href_kind: "homie",
      meta: {
        identity: {
          kind: "person",
          contexts: {
            cardattack: { role: "homie", href: "/cardattack/homies/timeout" },
          },
        },
      },
    },
    {
      id: 676,
      slug: "light-the-beam",
      href: "/cardattack/clans/light-the-beam",
      href_kind: "clan",
      meta: {
        identity: {
          kind: "group",
          contexts: {
            cardattack: {
              role: "clan",
              href: "/cardattack/clans/light-the-beam",
            },
          },
        },
      },
    },
  ];
  const inventory = {
    homies: [{ id: 104, name: "Chris Webber", slug: "timeout" }],
    clans: [{ id: 56, name: "Sacramento Kings", slug: "light-the-beam" }],
    tags,
    edges: [],
  };
  const plan = planAdditions(
    inventory,
    { memberships: [claim] },
    {},
    "2026-12-25",
  );
  assert.deepEqual(plan.input, input);
  assert.equal(plan.report.totals.named, 1);
  assert.match(plan.coverage, /not exhaustive/);
  assert.equal(resolveScope(inventory, "clan", "the Kings"), "light-the-beam");
  assert.throws(() =>
    resolveScope(
      {
        ...inventory,
        clans: [
          ...inventory.clans,
          { id: 99, name: "Los Angeles Kings", slug: "la-kings" },
        ],
      },
      "clan",
      "Kings",
    ),
  );
  assert.equal(
    planAdditions(
      inventory,
      { memberships: [{ ...claim, reviewedOn: "2020-01-01" }] },
      {},
      "2026-12-25",
    ).input,
    null,
  );
});
test("SQL is additive only, preserves Bricks and uses existing identity guard", () => {
  const source = readFileSync(
    "db/operations/109_cardattack_source.sql",
    "utf8",
  );
  const body = source.split("AS $add$")[1].split("$add$;")[0];
  assert.match(body, /cipher:homie-tag-identity/);
  assert.match(body, /READ_COMMITTED_REQUIRED/);
  assert.match(
    body,
    /ON CONFLICT\(source_tag_id,relation_type,target_tag_id\) DO NOTHING/,
  );
  assert.equal(
    /\b(?:UPDATE|DELETE|ALTER|TRUNCATE)\b|\bEXECUTE\b/.test(body),
    false,
  );
  assert.match(body, /cardattack_private\.receipt/);
  assert.match(body, /dojo\.audit_log/);
  const migration = readFileSync(
    "db/migrations/109_cardattack_membership_boundary.sql",
    "utf8",
  );
  assert.match(
    migration,
    /CardAttack setup changed existing domain, Bricks or migration state/,
  );
  const temporaryGrant = migration
    .split("DO $temporary$")[1]
    .split("$temporary$;")[0];
  assert.match(temporaryGrant, /WITH INHERIT TRUE, SET TRUE GRANTED BY %I/);
  assert.doesNotMatch(temporaryGrant, /\bADMIN\b/);
  assert.match(
    migration,
    /REVOKE cardattack_routine_owner FROM %I GRANTED BY %I/,
  );
  const delegation = migration
    .split("DO $delegation$")[1]
    .split("$delegation$;")[0];
  const revoke = delegation.indexOf("REVOKE cardattack_routine_owner");
  assert.ok(revoke > delegation.lastIndexOf("GRANT EXECUTE ON FUNCTION"));
  assert.ok(revoke > delegation.indexOf("development_verify_v1()"));
  assert.match(
    delegation,
    /GRANT EXECUTE ON FUNCTION cardattack_private\.issues_v1\(name\) TO tullyelly_admin,neondb_owner/,
  );
  assert.equal(delegation.slice(revoke).includes("GRANT "), false);
  const policy = readFileSync(
    "db/operations/109_cardattack_policy.sql",
    "utf8",
  );
  assert.match(
    policy,
    /proc\.proname='issues_v1' AND proc\.proargtypes::text='19'/,
  );
  assert.match(policy, /rolname IN \('tullyelly_admin','neondb_owner'\)/);
  assert.equal(/CREATE TRIGGER/.test(migration), false);
  assert.equal(/GRANT[^;]*TO bricks_/.test(migration), false);
  assert.equal(routinePolicies(migration, "cardattack").length, 8);
  for (const [file, expected] of Object.entries({
    "105_bricks_automation_boundary.sql":
      "efef0a337369779f6f9fec2fbabd594516757ec11960dcd17382be63b492fec3",
    "106_bricks_application_policy.sql":
      "0fc3d7dadf8a2ffdc2ba8e1d0d52f49bf1abb7a05e600a919d434647df77cc74",
    "107_bricks_runtime_enrollment.sql":
      "97db60619080a51a41b00ad418eafec08ada7d8eb473df3dc10a231363a7d133",
    "108_bricks_credential_bootstrap.sql":
      "438ddc06c554b5c2da78ea9e09138641ddaba650b1c6432dae02dccdf8ff9770",
  }))
    assert.equal(hash(readFileSync("db/migrations/" + file, "utf8")), expected);
});
test("ledger and artifact fingerprints accept only exact LF/CRLF source encodings", () => {
  const sql = readFileSync(
      "db/migrations/109_cardattack_membership_boundary.sql",
      "utf8",
    ),
    ledger = readFileSync("db/operations/109_record_applied.sql", "utf8");
  for (const m of sql.matchAll(/AS \$(\w+)\$([\s\S]*?)\$\1\$;/g)) {
    const pins = sqlRoutineBodyHashes(m[2]);
    if (m[1] === "claim") {
      assert.ok(pins.every((pin) => ledger.includes(pin)));
      assert.equal(pins.includes(hash(m[2].trim())), false);
    }
  }
  assert.match(
    readFileSync("db/migrations/110_cardattack_runtime_enrollment.sql", "utf8"),
    /temporary-only/,
  );
  assert.equal(
    /pg_authid/.test(
      readFileSync(
        "db/migrations/110_cardattack_runtime_enrollment.sql",
        "utf8",
      ),
    ),
    false,
  );
});
test("owner installer and checkout adapters are syntactically safe and never read a runtime secret", () => {
  const result = spawnSync(
    "/usr/bin/python3",
    [
      "-c",
      "import ast; from pathlib import Path; ast.parse(Path('deployment/bricks/install.py').read_text())",
    ],
    { encoding: "utf8" },
  );
  assert.equal(result.status, 0, result.stderr);
  const adapter = readFileSync("scripts/automation/transport.ts", "utf8");
  assert.equal(/readFile|\.env|DATABASE_URL/.test(adapter), false);
  assert.match(
    readFileSync("deployment/bricks/install.py", "utf8"),
    /re\.fullmatch/,
  );
});

test("no-input terminal operations do not hang; JSON limits and split UTF-8 are preserved", async () => {
  const terminal = {
    isTTY: true,
    async *[Symbol.asyncIterator](): AsyncGenerator<Buffer> {
      throw new Error("must not wait for terminal EOF");
    },
  };
  assert.deepEqual(await readOperationInput("ready", 100, terminal), {});
  assert.deepEqual(
    await readOperationInput("development-verify", 100, terminal),
    {},
  );
  const raw = Buffer.from(JSON.stringify({ name: "Kareem’s team" }));
  const stream = {
    async *[Symbol.asyncIterator]() {
      for (let i = 0; i < raw.length; i++) yield raw.subarray(i, i + 1);
    },
  };
  assert.deepEqual(await readOperationInput("save", 100, stream), {
    name: "Kareem’s team",
  });
  await assert.rejects(readOperationInput("save", 2, stream), {
    code: "INVALID_INPUT",
  });
});

test("installer accepts sudo tag reordering while rejecting broader passwordless rules", () => {
  const result = spawnSync(
    "/usr/bin/python3",
    [
      "-c",
      `
import ast,re
from pathlib import Path
tree=ast.parse(Path('deployment/bricks/install.py').read_text())
node=next(n for n in tree.body if isinstance(n,ast.FunctionDef) and n.name=='protected_operation_rule')
namespace={'re':re}
exec(compile(ast.Module(body=[node],type_ignores=[]),'<reviewed-rule-parser>','exec'),namespace)
check=namespace['protected_operation_rule']
for domain in ['bricks','cardattack']:
 for tags in ['NOPASSWD: NOSETENV:','NOSETENV: NOPASSWD:']:
  line=f'    (tullyelly-{domain}) {tags} /usr/local/sbin/tullyelly-{domain} ""'
  assert check(line).group(1)==f'tullyelly-{domain}'
for line in [
 '(root) NOSETENV: NOPASSWD: /usr/local/sbin/tullyelly-bricks ""',
 '(tullyelly-bricks) NOPASSWD: ALL',
 '(ALL : ALL) NOSETENV: NOPASSWD: ALL',
 '(tullyelly-bricks) NOPASSWD: /usr/local/sbin/tullyelly-bricks ""',
 '(tullyelly-bricks) SETENV: NOPASSWD: /usr/local/sbin/tullyelly-bricks ""',
 '(tullyelly-bricks) NOSETENV: NOPASSWD: /usr/local/sbin/tullyelly-bricks *',
 '(tullyelly-bricks) NOSETENV: NOPASSWD: /usr/local/sbin/tullyelly-bricks --sql',
 '(tullyelly-bricks) NOSETENV: NOPASSWD: /usr/local/sbin/tullyelly-cardattack ""',
 '(tullyelly-bricks) NOSETENV: NOPASSWD: /bin/sh ""',
 '(tullyelly-bricks) NOSETENV: NOPASSWD: /usr/local/sbin/tullyelly-bricks "", /bin/sh',
 '(tullyelly-bricks) NOSETENV: NOPASSWD: /usr/local/sbin/tullyelly-bricks "" # extra',
]:
 assert check(line) is None,line
`,
    ],
    { encoding: "utf8" },
  );
  assert.equal(result.status, 0, result.stderr);
});
