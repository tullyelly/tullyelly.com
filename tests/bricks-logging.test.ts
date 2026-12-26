import { sqlRoutineBodyHashes } from "../scripts/automation/sql-source";
import assert from "node:assert/strict";
import { test } from "node:test";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import {
  automationEnvelopeSchema,
  bricksLogSchema,
  bricksRequestId,
  bricksMdx,
  BricksLogError,
  safeBricksError,
  type BricksLogInput,
} from "../lib/bricks-logging";
import {
  executeProtected,
  type ProtectedContext,
  type DatabaseSession,
} from "../scripts/automation/engine";
import {
  strictConnection,
  assertReviewedPolicies,
  assertRoutineExecutionPolicy,
} from "../scripts/automation/security";
import { invokeBricksOperation } from "../scripts/bricks-runtime";
import { createBricksMcpHandler } from "../scripts/bricks-mcp";
const input: BricksLogInput = {
  legoId: "30732",
  buildDate: "2026-12-13",
  bags: "1",
  status: "finished",
  setName: "Alex's Campfire Conflict",
  reviewScore: 7.9,
  pieceCount: 31,
};
const envelope = (body = input) => ({
  version: 1 as const,
  operation: "bricks.save.v1" as const,
  requestId: bricksRequestId(body),
  input: body,
});
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
type State = {
  header: Record<string, unknown> | null;
  day: Record<string, unknown> | null;
  receipts: Record<string, Record<string, unknown>>;
};
function fixture() {
  let state: State = { header: null, day: null, receipts: {} };
  const queries: { sql: string; values?: unknown[] }[] = [],
    events: Record<string, unknown>[] = [];
  const fault = {
    lostReply: false,
    failedCommit: false,
    readUnavailable: false,
    revoked: false,
    wrongTarget: false,
    tampered: false,
    rotate: false,
    disableBeforeCommit: false,
  };
  let queue = Promise.resolve();
  let writes = 0,
    connections = 0;
  const context: ProtectedContext = {
    development: false,
    async authorize() {
      if (fault.revoked || (fault.disableBeforeCommit && writes > 0))
        throw new BricksLogError("OWNER_DISABLED_OR_REVOKED");
    },
    async checkArtifact() {
      if (fault.tampered) throw new BricksLogError("ARTIFACT_TAMPERED");
    },
    async inspect() {
      if (fault.wrongTarget) throw new BricksLogError("WRONG_TARGET");
      return { issues: [] };
    },
    audit(e) {
      events.push(e);
    },
    async open() {
      connections++;
      if (fault.rotate)
        throw new Error("private driver details must not escape");
      let pending: State | undefined;
      let release: (() => void) | undefined;
      const db: DatabaseSession = {
        async query(sql, values) {
          queries.push({ sql, values });
          if (sql === "BEGIN") {
            const previous = queue;
            queue = new Promise<void>((resolve) => {
              release = resolve;
            });
            await previous;
            pending = structuredClone(state);
          }
          if (sql.includes("bricks_save_v1")) {
            writes++;
            const requestId = String(values![0]),
              body = JSON.parse(String(values![1]));
            const fp = hash(JSON.stringify(body));
            if (pending!.receipts[requestId])
              return {
                rows: [
                  {
                    result:
                      pending!.receipts[requestId].fingerprint === fp
                        ? pending!.receipts[requestId]
                        : { ok: false, error: "REQUEST_ID_CONFLICT" },
                  },
                ],
              };
            if (
              pending!.day &&
              pending!.day.bags !== body.bags &&
              body.replace?.expectedBags !== pending!.day.bags
            )
              return {
                rows: [{ result: { ok: false, error: "CONFIRM_DAILY_TOTAL" } }],
              };
            const existed = !!pending!.day,
              updated = existed && pending!.day!.bags !== body.bags;
            pending!.header ??= {
              id: "11",
              lego_id: body.legoId,
              set_name: body.setName,
              tag: body.tag ?? null,
              piece_count: body.pieceCount ?? null,
              review_score: Number(body.reviewScore).toFixed(2),
            };
            pending!.day = {
              id: "12",
              build_date: body.buildDate,
              bags: body.bags,
            };
            const receipt = {
              ok: true,
              requestId,
              fingerprint: fp,
              ...pending!.header,
              ...pending!.day,
              header_id: "11",
              day_id: "12",
              outcome: updated ? "updated" : existed ? "reused" : "created",
              narrativeStatus: body.status,
            };
            pending!.receipts[requestId] = receipt;
            return { rows: [{ result: receipt }] };
          }
          if (sql.includes("bricks_read_v1")) {
            if (fault.readUnavailable) throw new Error("read down");
            return {
              rows: [
                {
                  result: {
                    header: state.header,
                    day: state.day,
                    receipt: state.receipts[String(values![2])] ?? null,
                  },
                },
              ],
            };
          }
          if (sql === "COMMIT" && pending) {
            if (fault.failedCommit) {
              fault.failedCommit = false;
              throw new Error("never committed");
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
    connections: () => connections,
  };
}
test("typed input rejects SQL, identities, targets, invalid dates, missing status and ratings", () => {
  for (const body of [
    { ...input, sql: "SELECT 1" },
    { ...input, actorId: "fake" },
    { ...input, target: "dev" },
    { ...input, buildDate: "2026-02-30" },
    { ...input, status: undefined },
    { ...input, reviewScore: 0 },
    { ...input, reviewScore: 10.1 },
    { ...input, bags: " " },
  ])
    assert.equal(bricksLogSchema.safeParse(body).success, false);
  assert.equal(
    automationEnvelopeSchema.safeParse({ ...envelope(), password: "fake" })
      .success,
    false,
  );
});
test("stable request identity survives object ordering; changed facts get a different ID", () => {
  assert.equal(bricksRequestId(input), bricksRequestId({ ...input }));
  assert.notEqual(
    bricksRequestId(input),
    bricksRequestId({ ...input, bags: "2" }),
  );
  assert.ok(automationEnvelopeSchema.safeParse(envelope()).success);
});
test("save, committed readback and replay retain apostrophe, decimal and actual IDs", async () => {
  const f = fixture(),
    a = await executeProtected(f.context, envelope()),
    b = await executeProtected(f.context, envelope());
  assert.deepEqual(a, b);
  const r = a.receipt as Record<string, unknown>;
  assert.equal(r.set_name, input.setName);
  assert.equal(r.review_score, "7.90");
  assert.equal(r.header_id, "11");
  assert.equal(r.day_id, "12");
  assert.equal(Object.keys(f.state().receipts).length, 1);
  assert.ok(f.queries.every((q) => !q.sql.includes(input.setName!)));
  assert.ok(f.queries.some((q) => q.values?.includes(JSON.stringify(input))));
  assert.ok(
    f.queries.filter((q) => /INSERT|UPDATE|DELETE/.test(q.sql)).length === 0,
  );
});
test("a new request for matching facts reuses the rows and preserves curated score", async () => {
  const f = fixture();
  await executeProtected(f.context, envelope());
  const next = envelope({ ...input, reviewScore: 2, status: "in-progress" });
  const result = await executeProtected(f.context, next);
  assert.equal(
    (result.receipt as Record<string, unknown>).review_score,
    "7.90",
  );
  assert.equal((result.receipt as Record<string, unknown>).outcome, "reused");
});
test("conflicting daily total is denied; confirmed compare-and-replace creates a new receipt", async () => {
  const f = fixture();
  await executeProtected(f.context, envelope());
  assert.equal(
    (await executeProtected(f.context, envelope({ ...input, bags: "2" })))
      .error,
    "CONFIRM_DAILY_TOTAL",
  );
  const result = await executeProtected(
    f.context,
    envelope({ ...input, bags: "2", replace: { expectedBags: "1" } }),
  );
  assert.equal((result.receipt as Record<string, unknown>).outcome, "updated");
});
test("reusing a request ID with different payload is rejected", async () => {
  const f = fixture();
  await executeProtected(f.context, envelope());
  const result = await executeProtected(f.context, {
    ...envelope(),
    input: { ...input, bags: "2" },
  });
  assert.equal(result.error, "REQUEST_ID_CONFLICT");
  assert.equal(f.state().day!.bags, "1");
});
test("lost commit reply reconciles the receipt without a second save", async () => {
  const f = fixture();
  f.fault.lostReply = true;
  assert.equal(
    (await executeProtected(f.context, envelope())).database,
    "saved",
  );
  assert.equal(f.writes(), 1);
  assert.equal(Object.keys(f.state().receipts).length, 1);
});
test("authoritative absence after a failed commit permits one bounded retry", async () => {
  const f = fixture();
  f.fault.failedCommit = true;
  assert.equal(
    (await executeProtected(f.context, envelope())).database,
    "saved",
  );
  assert.equal(f.writes(), 2);
  assert.equal(Object.keys(f.state().receipts).length, 1);
});
test("unavailable recovery read never blindly retries a save", async () => {
  const f = fixture();
  f.fault.lostReply = true;
  f.fault.readUnavailable = true;
  await assert.rejects(executeProtected(f.context, envelope()), {
    code: "COMMIT_UNCERTAIN_READ_UNAVAILABLE",
  });
  assert.equal(f.writes(), 1);
  assert.equal(Object.keys(f.state().receipts).length, 1);
});
test("revocation before commit rolls back facts and receipts", async () => {
  const f = fixture();
  f.fault.disableBeforeCommit = true;
  await assert.rejects(executeProtected(f.context, envelope()), {
    code: "OWNER_DISABLED_OR_REVOKED",
  });
  assert.equal(f.state().header, null);
  assert.equal(Object.keys(f.state().receipts).length, 0);
});
test("tamper, wrong target and expired owner prevent writes; credential failure is sanitized", async () => {
  for (const key of ["tampered", "wrongTarget", "revoked"] as const) {
    const f = fixture();
    f.fault[key] = true;
    await assert.rejects(executeProtected(f.context, envelope()));
    assert.equal(f.writes(), 0);
  }
  const f = fixture();
  f.fault.rotate = true;
  try {
    await executeProtected(f.context, envelope());
    assert.fail();
  } catch (e) {
    assert.deepEqual(safeBricksError(e), { error: "AUTOMATION_UNAVAILABLE" });
  }
});
test("TLS configuration cannot be overridden by URL settings or environment input", () => {
  const c = {
    host: "fixture.neon.tech",
    port: 5432 as const,
    user: "bricks_runtime_prod",
    database: "tullyelly_db",
    password: "fixture-only-not-a-real-credential",
  };
  const pins = [hash(c.host)];
  const config = strictConnection(c, "production", pins);
  assert.equal(config.connectionString, undefined);
  assert.deepEqual(config.ssl, {
    rejectUnauthorized: true,
    servername: c.host,
    minVersion: "TLSv1.2",
  });
  for (const bad of [
    { ...c, ssl: { rejectUnauthorized: false } },
    { ...c, options: "-c role=admin" },
    { ...c, host: "wrong.neon.tech" },
    { ...c, user: "tullyelly_admin" },
  ])
    assert.throws(() => strictConnection(bad, "production", pins));
});
test("preview and missing Chronicle recovery have no privileged side effects", async () => {
  const result = await invokeBricksOperation("preview", input);
  assert.equal(result.database, "not-saved");
  assert.ok(
    bricksMdx({ ...input, setName: "<x>{a}" }).includes(
      "&#60;x&#62;&#123;a&#125;",
    ),
  );
});
test("production cannot invoke development mutation probes", async () => {
  const f = fixture();
  await assert.rejects(
    executeProtected(f.context, {
      version: 1,
      operation: "development.verify.v1",
    }),
    { code: "DEVELOPMENT_ONLY" },
  );
  assert.equal(f.connections(), 0);
});
test("SQL exposes only fixed definer routines with private receipts, audits and disabled installation", () => {
  const sql = readFileSync(
    "db/migrations/105_bricks_automation_boundary.sql",
    "utf8",
  );
  assert.equal(
    (
      sql.match(
        /LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp/g,
      ) ?? []
    ).length,
    7,
  );
  assert.ok(sql.includes("REVOKE ALL ON ALL FUNCTIONS"));
  assert.ok(sql.includes("request_id uuid PRIMARY KEY"));
  assert.ok(sql.includes("REQUEST_ID_CONFLICT"));
  assert.ok(sql.includes("DEFAULT false"));
  assert.ok(sql.includes("PRIVILEGE_DRIFT"));
  assert.ok(sql.includes("DATABASE_ACCESS"));
  assert.ok(sql.includes("OTHER_CALLABLE_ROUTINES"));
  // Catalog predicates must guard type-specific calls inside CASE. PostgreSQL
  // may evaluate WHERE conjuncts in any order, including on TOAST/index rows.
  assert.match(
    sql,
    /CASE WHEN c\.relkind='S' THEN has_sequence_privilege\(p_login,c\.oid,'USAGE,SELECT,UPDATE'\) ELSE false END/,
  );
  assert.equal(
    (sql.match(/CASE WHEN c\.relkind IN \('r','p','v','m','f'\) THEN/g) ?? [])
      .length,
    2,
  );
  assert.doesNotMatch(sql, /c\.relkind='S' AND has_sequence_privilege/);
  assert.ok(sql.includes("NOLOGIN NOINHERIT NOSUPERUSER"));
  const routine = sql.slice(
    sql.indexOf("CREATE FUNCTION automation_private.issues_v1"),
    sql.indexOf("-- Definer row locks"),
  );
  assert.equal(/\bEXECUTE\s+(?:format|')/i.test(routine), false);
  const hardening = readFileSync(
    "db/migrations/106_bricks_application_policy.sql",
    "utf8",
  );
  assert.ok(hardening.includes("NATIVE_POLICY_DRIFT"));
  assert.ok(hardening.includes("DEFINER_DEPENDENCY_DRIFT"));
  assert.ok(hardening.includes("OBJECT_AUTHORITY_DRIFT"));
  assert.ok(hardening.includes("UNRELATED_SERVER_AUTHORITY"));
  assert.ok(hardening.includes("read_enabled=false,write_enabled=false"));
  assert.ok(hardening.includes("GRANTED BY %I"));
  assert.doesNotMatch(hardening, /\b(?:GRANT|REVOKE)[^;]+ON DATABASE/i);
  assert.doesNotMatch(
    hardening,
    /\b(?:GRANT|REVOKE)[^;]+ON FUNCTION pg_catalog/i,
  );
  assert.doesNotMatch(hardening, /REVOKE[^;]+FROM PUBLIC/i);
  assert.doesNotMatch(hardening, /ALTER ROLE %I LOGIN/);
  assert.equal(
    hash(sql),
    "efef0a337369779f6f9fec2fbabd594516757ec11960dcd17382be63b492fec3",
  );
});
test("routine fingerprints accept only exact LF/CRLF variants and ledger uses the same pins", () => {
  const source = readFileSync(
    "db/migrations/105_bricks_automation_boundary.sql",
    "utf8",
  );
  const assertions = readFileSync("db/operations/105_assertions.sql", "utf8");
  const sha = (value: string) =>
    createHash("sha256").update(value).digest("hex");
  const definitions = [
    ...source.matchAll(
      /CREATE FUNCTION (automation_api|automation_private)\.(\w+)\([^]*?AS \$(\w+)\$([^]*?)\$\3\$;/g,
    ),
  ];
  assert.equal(definitions.length, 7);
  for (const definition of definitions) {
    const body = definition[4];
    const pins = sqlRoutineBodyHashes(body);
    assert.equal(pins[0], sha(body));
    assert.equal(pins[1], sha(body.replace(/\n/g, "\r\n")));
    assert.deepEqual(sqlRoutineBodyHashes(body.replace(/\n/g, "\r\n")), pins);
    assert.ok(assertions.includes(`IN ('${pins[0]}','${pins[1]}')`));
    assert.equal(
      pins.includes(sha(body.replace("BEGIN", "BEGIN\n NULL;"))),
      false,
    );
    assert.equal(pins.includes(sha(body.replace("\n", "\r\n"))), false);
    assert.equal(pins.includes(sha(body.trim())), false);
  }
});
test("PL/pgSQL local names cannot collide with SQL relation aliases", () => {
  let checked = 0;
  for (const filename of [
    "db/migrations/105_bricks_automation_boundary.sql",
    "db/migrations/106_bricks_application_policy.sql",
    "db/migrations/107_bricks_runtime_enrollment.sql",
  ]) {
    const sql = readFileSync(filename, "utf8");
    for (const block of sql.matchAll(/\$(\w+)\$([\s\S]*?)\$\1\$/g)) {
      const declarations = /\bDECLARE([\s\S]*?)\bBEGIN/i.exec(block[2]);
      if (!declarations) continue;
      checked++;
      const locals = declarations[1].split(";").flatMap((declaration) => {
        const name = /^\s*(\w+)\s+/.exec(declaration)?.[1];
        return name ? [name.toLowerCase()] : [];
      });
      const aliases = [
        ...block[2].matchAll(
          /\b(?:FROM|JOIN)\s+[\w.]+(?:\([^;]*?\))?\s+(?:AS\s+)?(\w+)/gi,
        ),
      ].map((match) => match[1].toLowerCase());
      assert.deepEqual(
        locals.filter((name) => aliases.includes(name)),
        [],
        `${filename}: ${block[1]} local variable shadows a SQL alias`,
      );
    }
  }
  assert.ok(checked >= 10);
});
test("the old admin enrollment path is permanently removed", () => {
  const child = spawnSync(
    process.execPath,
    ["--import", "tsx", "scripts/bricks-configure.ts", "enable"],
    { encoding: "utf8" },
  );
  assert.ifError(child.error);
  assert.equal(child.status, 1);
  assert.equal(JSON.parse(child.stdout).error, "ADMIN_ENROLLMENT_REMOVED");
  const source = readFileSync("scripts/bricks-runtime.ts", "utf8");
  assert.equal(/DATABASE_URL|readFile|\.env|writeFile/.test(source), false);
});
test("real MCP subprocess lists and previews typed tools without a database", () => {
  const child = spawnSync(
    process.execPath,
    ["--import", "tsx", "scripts/bricks-mcp.ts"],
    {
      input:
        [
          {
            jsonrpc: "2.0",
            id: 1,
            method: "initialize",
            params: { protocolVersion: "2025-11-25" },
          },
          {
            jsonrpc: "2.0",
            id: 2,
            method: "tools/call",
            params: { name: "bricks_preview_build", arguments: input },
          },
        ]
          .map((x) => JSON.stringify(x))
          .join("\n") + "\n",
      encoding: "utf8",
      timeout: 30000,
    },
  );
  assert.ifError(child.error);
  assert.equal(child.status, 0, child.stderr);
  const records = child.stdout
    .trim()
    .split("\n")
    .map((x) => JSON.parse(x));
  assert.equal(records[1].result.structuredContent.database, "not-saved");
});
test("MCP rejects unknown methods and raw SQL arguments", async () => {
  const handler = createBricksMcpHandler();
  await handler({ jsonrpc: "2.0", id: 1, method: "initialize" });
  const result = await handler({
    jsonrpc: "2.0",
    id: 2,
    method: "tools/call",
    params: { name: "bricks_log_build", arguments: { sql: "SELECT 1" } },
  });
  assert.ok(JSON.stringify(result).includes('"isError":true'));
});

test("effective pg TLS rejects an untrusted chain and a trusted certificate with the wrong hostname", async () => {
  const { mkdtemp, readFile, rm } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const net = await import("node:net"),
    tls = await import("node:tls");
  const { Client } = await import("pg");
  const directory = await mkdtemp(join(tmpdir(), "bricks-tls-"));
  try {
    const generated = spawnSync(
      "openssl",
      [
        "req",
        "-x509",
        "-newkey",
        "rsa:2048",
        "-nodes",
        "-keyout",
        join(directory, "key.pem"),
        "-out",
        join(directory, "cert.pem"),
        "-days",
        "1",
        "-subj",
        "/CN=localhost",
        "-addext",
        "subjectAltName=DNS:localhost",
      ],
      { stdio: "ignore", timeout: 15000 },
    );
    assert.ifError(generated.error);
    assert.equal(generated.status, 0);
    const cert = await readFile(join(directory, "cert.pem")),
      key = await readFile(join(directory, "key.pem"));
    const sockets = new Set<import("node:net").Socket>();
    const server = net.createServer((socket) => {
      sockets.add(socket);
      socket.on("close", () => sockets.delete(socket));
      socket.on("error", () => undefined);
      socket.once("data", () => {
        socket.write("S");
        const secure = new tls.TLSSocket(socket, {
          isServer: true,
          secureContext: tls.createSecureContext({ key, cert }),
        });
        secure.on("error", () => secure.destroy());
      });
    });
    await new Promise<void>((resolve) =>
      server.listen(0, "127.0.0.1", resolve),
    );
    const port = (server.address() as import("node:net").AddressInfo).port;
    try {
      const secret = {
        host: "fixture.neon.tech",
        port: 5432 as const,
        user: "bricks_runtime_prod",
        database: "tullyelly_db",
        password: "fixture-only-not-a-real-credential",
      };
      const approved = strictConnection(secret, "production", [
        hash(secret.host),
      ]);
      for (const trusted of [false, true]) {
        // Test-only loopback transport; production accepts only the private pinned host.
        const db = new Client({
          ...approved,
          host: "127.0.0.1",
          port,
          ssl: {
            ...(approved.ssl as import("node:tls").ConnectionOptions),
            ...(trusted ? { ca: cert } : {}),
          },
        });
        await assert.rejects(db.connect(), (error: unknown) => {
          const code = (error as { code: string }).code;
          return trusted
            ? code === "ERR_TLS_CERT_ALTNAME_INVALID"
            : [
                "DEPTH_ZERO_SELF_SIGNED_CERT",
                "SELF_SIGNED_CERT_IN_CHAIN",
              ].includes(code);
        });
        await db.end();
      }
    } finally {
      for (const socket of sockets) socket.destroy();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("concurrent logical submissions share one modeled durable receipt", async () => {
  const f = fixture();
  const results = await Promise.all(
    Array.from({ length: 5 }, () => executeProtected(f.context, envelope())),
  );
  assert.ok(
    results.every((r) => JSON.stringify(r) === JSON.stringify(results[0])),
  );
  assert.equal(Object.keys(f.state().receipts).length, 1);
});
test("durable audit failure blocks opening a database connection", async () => {
  const f = fixture();
  f.context.audit = () => {
    throw new BricksLogError("AUDIT_FAILED");
  };
  await assert.rejects(executeProtected(f.context, envelope()), {
    code: "AUDIT_FAILED",
  });
  assert.equal(f.connections(), 0);
});
test("committed readback failure retains the receipt without automatically writing again", async () => {
  const f = fixture();
  f.fault.readUnavailable = true;
  await assert.rejects(executeProtected(f.context, envelope()), {
    code: "COMMITTED_READBACK_UNAVAILABLE",
  });
  assert.equal(f.writes(), 1);
  assert.equal(Object.keys(f.state().receipts).length, 1);
});
test("a spoofed caller environment cannot run the protected entry as the checkout owner", () => {
  const child = spawnSync(
    process.execPath,
    ["--import", "tsx", "scripts/automation/protected-runner.ts"],
    {
      input: JSON.stringify(envelope()),
      encoding: "utf8",
      timeout: 15000,
      env: {
        ...process.env,
        SUDO_UID: String(process.getuid?.()),
        SUDO_COMMAND: "/usr/local/sbin/tullyelly-bricks",
      },
    },
  );
  assert.ifError(child.error);
  assert.equal(child.status, 1);
  assert.equal(JSON.parse(child.stdout).error, "PROTECTED_IDENTITY_REQUIRED");
});
test("health cannot accept raw SQL or target configuration even when no build is supplied", async () => {
  await assert.rejects(invokeBricksOperation("ready", { sql: "SELECT 1" }), {
    code: "INVALID_INPUT",
  });
});

test("reviewed ambient permissions pass while every fingerprint change fails closed", () => {
  const expected = {
    native: hash("reviewed PUBLIC platform"),
    dependencies: hash("reviewed owner dependencies"),
  };
  assert.doesNotThrow(() => assertReviewedPolicies(expected, expected));
  for (const key of ["native", "dependencies"] as const) {
    for (const changed of [
      undefined,
      null,
      hash("extra grant"),
      hash("PUBLIC revoked"),
      hash("changed function body"),
      "",
    ]) {
      assert.throws(
        () => assertReviewedPolicies({ ...expected, [key]: changed }, expected),
        {
          code:
            key === "native"
              ? "DATABASE_NATIVE_POLICY_DRIFT"
              : "DATABASE_DEPENDENCY_POLICY_DRIFT",
        },
      );
    }
  }
});
test("development proof denies application access without pretending platform TEMP is denied", async () => {
  const denied: string[] = [];
  const context: ProtectedContext = {
    development: true,
    async authorize() {},
    async checkArtifact() {},
    async inspect() {
      return {};
    },
    audit() {},
    async open() {
      return {
        async end() {},
        async query(sql: string) {
          if (
            /^(?:SELECT \* FROM|DELETE FROM|UPDATE dojo|INSERT INTO dojo|SET ROLE|CREATE TABLE|CREATE SCHEMA|DO \$probe\$|SELECT pg_catalog\.(?:set_config|query_to_xml))/.test(
              sql,
            )
          ) {
            denied.push(sql);
            throw Object.assign(new Error("denied"), { code: "42501" });
          }
          return {
            rows: sql.includes("development_verify_v1")
              ? [{ result: { ok: true, fixtureRolledBack: true } }]
              : [],
          };
        },
      };
    },
  };
  const result = await executeProtected(context, {
    version: 1,
    operation: "development.verify.v1",
  });
  assert.equal(result.directAccessDenied, true);
  assert.equal(denied.length, 11);
  assert.ok(denied.some((sql) => sql.startsWith("CREATE TABLE public.")));
  assert.ok(denied.some((sql) => sql.includes("query_to_xml")));
  assert.equal(
    denied.some((sql) => sql.startsWith("CREATE TEMP")),
    false,
  );
  assert.ok(denied.some((sql) => sql.includes("CREATE TRIGGER")));
});

test("authorization routine execution attributes cannot drift into cached or alternate execution", () => {
  const reviewed = {
    language: "plpgsql",
    volatility: "v",
    parallel: "u",
    leakproof: false,
    kind: "f",
  };
  assert.doesNotThrow(() => assertRoutineExecutionPolicy(reviewed));
  for (const [key, value] of Object.entries({
    language: "sql",
    volatility: "i",
    parallel: "s",
    leakproof: true,
    kind: "p",
  })) {
    assert.throws(
      () => assertRoutineExecutionPolicy({ ...reviewed, [key]: value }),
      { code: "DATABASE_CODE_DRIFT" },
    );
    const missing = { ...reviewed } as Record<string, unknown>;
    delete missing[key];
    assert.throws(() => assertRoutineExecutionPolicy(missing), {
      code: "DATABASE_CODE_DRIFT",
    });
  }
});

test("applied Bricks packages are immutable and credential bootstrap preserves authority", () => {
  for (const [file, expected] of [
    [
      "105_bricks_automation_boundary.sql",
      "efef0a337369779f6f9fec2fbabd594516757ec11960dcd17382be63b492fec3",
    ],
    [
      "106_bricks_application_policy.sql",
      "0fc3d7dadf8a2ffdc2ba8e1d0d52f49bf1abb7a05e600a919d434647df77cc74",
    ],
    [
      "107_bricks_runtime_enrollment.sql",
      "97db60619080a51a41b00ad418eafec08ada7d8eb473df3dc10a231363a7d133",
    ],
  ]) {
    assert.equal(
      createHash("sha256")
        .update(readFileSync(`db/migrations/${file}`))
        .digest("hex"),
      expected,
    );
  }
  const source = readFileSync(
    "db/migrations/108_bricks_credential_bootstrap.sql",
    "utf8",
  );
  const sql = source.replace(/--[^\n]*/g, "");
  assert.doesNotMatch(
    sql,
    /\b(?:GRANT|REVOKE|CREATE\s+(?:ROLE|FUNCTION|TABLE)|VALID\s+UNTIL|NOLOGIN|BYPASSRLS)\b/i,
  );
  assert.match(sql, /gen_random_uuid\(\)::text\|\|gen_random_uuid\(\)::text/);
  assert.match(
    sql,
    /EXECUTE format\('ALTER ROLE %I PASSWORD %L',v_login,v_temporary\)/,
  );
  assert.match(sql, /v_temporary:=NULL/);
  assert.doesNotMatch(
    sql,
    /pg_authid|RAISE[^;]*v_temporary|SELECT\s+v_temporary|RETURN\s+v_temporary/,
  );
  assert.match(sql, /107_bricks_runtime_enrollment\.sql/);
  assert.match(sql, /bootstrap already committed/);
  assert.match(
    sql,
    /'credential_phase','temporary-only','final_credential_provisioned',false/,
  );
  assert.match(sql, /rolvaliduntil IS NOT DISTINCT FROM v_expires/);
});
