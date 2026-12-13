import assert from "node:assert/strict";
import { test } from "node:test";
import {
  mkdtemp,
  chmod,
  mkdir,
  writeFile,
  rm,
  symlink,
} from "node:fs/promises";
import { tmpdir, userInfo } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import {
  saveBricksLog,
  readBricksLog,
  type BricksClient,
  type BricksPool,
  type BricksLogInput,
  BricksLogError,
} from "../lib/bricks-logging";
import {
  authorizeBricksOwner,
  bricksMdx,
  invokeBricksOperation,
  safeBricksError,
  assertBricksRuntimeEnvironment,
} from "../scripts/bricks-runtime";
import { createBricksMcpHandler } from "../scripts/bricks-mcp";

const build: BricksLogInput = {
  legoId: "30732",
  setName: "Alex's Campfire Conflict",
  tag: "minecraft",
  pieceCount: 31,
  reviewScore: 7.9,
  buildDate: "2026-12-13",
  bags: "1",
  status: "finished",
};
const owner = async () => "local-owner:1000:giannis";
const noAudit = () => {};
type Row = Record<string, unknown>;

/** Safe stateful fixture, not a PostgreSQL substitute or a live integration test.
 * It models lock queues, unique keys and rollback to test adapter behavior.
 */
function fixture() {
  const headers: Row[] = [],
    days: Row[] = [],
    queries: { sql: string; values: unknown[] }[] = [];
  let lock = Promise.resolve();
  let nextHeader = 1,
    nextDay = 1;
  const faults = {
    wrongTarget: false,
    dayInsert: false,
    lostCommit: false,
    readback: false,
  };
  const pool: BricksPool = {
    async connect() {
      let unlock: (() => void) | undefined;
      let snapshot: { headers: Row[]; days: Row[] } | undefined;
      const query = async (sql: string, values: unknown[] = []) => {
        queries.push({ sql, values });
        let rows: Row[] = [];
        if (sql.includes("current_database()"))
          rows = [
            {
              database_name: "tullyelly_db",
              branch_id: faults.wrongTarget
                ? "development"
                : "br-withered-snow-aea0yck6",
              role_name: "tullyelly_admin",
            },
          ];
        else if (sql.startsWith("SELECT pg_advisory")) {
          const previous = lock;
          lock = new Promise<void>((resolve) => {
            unlock = resolve;
          });
          await previous;
          snapshot = {
            headers: structuredClone(headers),
            days: structuredClone(days),
          };
        } else if (
          sql.startsWith("SELECT") &&
          sql.includes("FROM dojo.bricks_header")
        ) {
          rows = headers.filter((row) => row.lego_id === values[0]);
        } else if (
          sql.startsWith("SELECT") &&
          sql.includes("FROM dojo.bricks_day")
        ) {
          if (faults.readback && !unlock)
            throw new Error("readback unavailable");
          rows = days
            .filter(
              (row) => row.header === values[0] && row.build_date === values[1],
            )
            .map(({ header: _header, ...row }) => row);
        } else if (sql.startsWith("INSERT INTO dojo.bricks_header")) {
          if (!headers.some((row) => row.lego_id === values[0])) {
            const row = {
              id: String(nextHeader++),
              lego_id: values[0],
              set_name: values[1],
              tag: values[2],
              piece_count: values[3],
              review_score: Number(values[4]).toFixed(2),
            };
            headers.push(row);
            rows = [row];
          }
        } else if (sql.startsWith("INSERT INTO dojo.bricks_day")) {
          if (faults.dayInsert) throw new Error("day insert failed");
          if (
            !days.some(
              (row) => row.header === values[0] && row.build_date === values[1],
            )
          ) {
            const row = {
              id: String(nextDay++),
              build_date: values[1],
              bags: values[2],
            };
            days.push({ ...row, header: values[0] });
            rows = [row];
          }
        } else if (sql.startsWith("UPDATE dojo.bricks_day")) {
          const row = days.find(
            (row) => row.id === values[0] && row.bags === values[1],
          );
          if (row) {
            row.bags = values[2];
            const { header: _header, ...day } = row;
            rows = [day];
          }
        } else if (sql === "ROLLBACK") {
          if (snapshot) {
            headers.splice(0, headers.length, ...snapshot.headers);
            days.splice(0, days.length, ...snapshot.days);
          }
          unlock?.();
          unlock = undefined;
        } else if (sql === "COMMIT") {
          unlock?.();
          unlock = undefined;
          if (faults.lostCommit) {
            faults.lostCommit = false;
            throw new Error("connection lost after commit");
          }
        }
        return { rows: structuredClone(rows), rowCount: rows.length };
      };
      return {
        query,
        release() {
          unlock?.();
        },
      } as unknown as BricksClient;
    },
  };
  return { pool, headers, days, queries, faults };
}

test("30732 safely round-trips the apostrophe and decimal, returns committed IDs, and replay is unchanged", async () => {
  const f = fixture();
  const events: Row[] = [];
  const saved = await saveBricksLog(f.pool, build, owner, (event) =>
    events.push(event),
  );
  assert.equal(saved.set_name, "Alex's Campfire Conflict");
  assert.equal(saved.review_score, "7.90");
  assert.equal(saved.header_id, "1");
  assert.equal(saved.day_id, "1");
  assert.equal(saved.outcome, "created");
  assert.equal(
    (await saveBricksLog(f.pool, build, owner, noAudit)).outcome,
    "reused",
  );
  assert.equal(f.headers.length, 1);
  assert.equal(f.days.length, 1);
  assert.equal(f.queries.filter((q) => q.sql.startsWith("UPDATE")).length, 0);
  assert.ok(f.queries.every((q) => !q.sql.includes(build.setName!)));
  assert.ok(
    f.queries.some(
      (q) => q.values.includes(build.setName!) && q.values.includes(7.9),
    ),
  );
  assert.equal(events[0].actor, "local-owner:1000:giannis");
});

test("concurrent submissions serialize to one header/day in the fixture", async () => {
  const f = fixture();
  const receipts = await Promise.all(
    Array.from({ length: 5 }, () =>
      saveBricksLog(f.pool, build, owner, noAudit),
    ),
  );
  assert.equal(f.headers.length, 1);
  assert.equal(f.days.length, 1);
  assert.equal(
    receipts.filter((receipt) => receipt.outcome === "created").length,
    1,
  );
});

test("existing curated score stays intact, partial progress then finish is narrative, prior dates survive", async () => {
  const f = fixture();
  await saveBricksLog(
    f.pool,
    { ...build, status: "in-progress", buildDate: "2026-12-12" },
    owner,
    noAudit,
  );
  const later = await saveBricksLog(
    f.pool,
    {
      legoId: build.legoId,
      buildDate: build.buildDate,
      bags: "1",
      status: "finished",
      reviewScore: 2,
    },
    owner,
    noAudit,
  );
  assert.equal(later.review_score, "7.90");
  assert.equal(later.status, "finished");
  assert.equal(f.days.length, 2);
  assert.equal(f.days[0].build_date, "2026-12-12");
  assert.ok(
    !Object.hasOwn(f.headers[0], "status") &&
      !Object.hasOwn(f.days[0], "status"),
  );
});

test("conflicting daily totals require compare-and-replace confirmation", async () => {
  const f = fixture();
  await saveBricksLog(f.pool, build, owner, noAudit);
  await assert.rejects(
    saveBricksLog(f.pool, { ...build, bags: "2" }, owner, noAudit),
    { code: "CONFIRM_DAILY_TOTAL", currentBags: "1" },
  );
  await assert.rejects(
    saveBricksLog(
      f.pool,
      { ...build, bags: "2", replace: { expectedBags: "0" } },
      owner,
      noAudit,
    ),
    { code: "CONFIRM_DAILY_TOTAL" },
  );
  const updated = await saveBricksLog(
    f.pool,
    { ...build, bags: "2", replace: { expectedBags: "1" } },
    owner,
    noAudit,
  );
  assert.equal(updated.outcome, "updated");
  assert.equal(f.days[0].bags, "2");
  assert.equal(
    (
      await saveBricksLog(
        f.pool,
        { ...build, bags: "2", replace: { expectedBags: "1" } },
        owner,
        noAudit,
      )
    ).outcome,
    "reused",
  );
});

test("reject invalid and SQL-shaped inputs before connecting", async () => {
  const f = fixture();
  for (const input of [
    { ...build, sql: "DROP TABLE" },
    { ...build, reviewScore: 0 },
    { ...build, reviewScore: 10.1 },
    { ...build, buildDate: "2026-02-30" },
    { ...build, bags: " " },
    { ...build, status: undefined },
    { ...build, legoId: "30732'" },
  ]) {
    await assert.rejects(saveBricksLog(f.pool, input, owner, noAudit), {
      code: "INVALID_INPUT",
    });
  }
  assert.equal(f.queries.length, 0);
});

test("denied owner, changed enablement, wrong target and missing score never persist", async () => {
  const f = fixture();
  await assert.rejects(
    saveBricksLog(
      f.pool,
      build,
      async () => {
        throw new BricksLogError("DENIED");
      },
      noAudit,
    ),
  );
  assert.equal(f.queries.length, 0);
  f.faults.wrongTarget = true;
  await assert.rejects(saveBricksLog(f.pool, build, owner, noAudit), {
    code: "WRONG_PRODUCTION_TARGET",
  });
  f.faults.wrongTarget = false;
  await assert.rejects(
    saveBricksLog(f.pool, { ...build, reviewScore: undefined }, owner, noAudit),
    { code: "NEW_SET_REQUIRES_NAME_AND_SCORE" },
  );
  let calls = 0;
  await assert.rejects(
    saveBricksLog(
      f.pool,
      build,
      async () => {
        if (++calls > 1) throw new BricksLogError("DISABLED");
        return "owner";
      },
      noAudit,
    ),
  );
  assert.equal(f.headers.length, 0);
  assert.equal(f.days.length, 0);
});

test("failure rolls back header and day; lost commit requires read-only reconciliation", async () => {
  const f = fixture();
  f.faults.dayInsert = true;
  await assert.rejects(saveBricksLog(f.pool, build, owner, noAudit));
  assert.equal(f.headers.length, 0);
  assert.equal(f.days.length, 0);
  f.faults.dayInsert = false;
  f.faults.lostCommit = true;
  await assert.rejects(saveBricksLog(f.pool, build, owner, noAudit), {
    code: "COMMIT_UNCERTAIN_READ_BEFORE_RETRY",
  });
  assert.equal(f.headers.length, 1);
  assert.equal(f.days.length, 1);
  const read = await readBricksLog(f.pool, build);
  assert.equal(read.header?.set_name, build.setName);
  assert.equal(read.day?.bags, "1");
  assert.equal(
    (await saveBricksLog(f.pool, build, owner, noAudit)).outcome,
    "reused",
  );
});

test("committed readback failure does not replay the write", async () => {
  const f = fixture();
  f.faults.readback = true;
  await assert.rejects(saveBricksLog(f.pool, build, owner, noAudit), {
    code: "COMMITTED_READBACK_UNAVAILABLE",
  });
  assert.equal(f.headers.length, 1);
  assert.equal(f.days.length, 1);
  f.faults.readback = false;
  assert.equal((await readBricksLog(f.pool, build)).day?.bags, "1");
});

test("metadata conflicts preserve the curated header", async () => {
  const f = fixture();
  await saveBricksLog(f.pool, build, owner, noAudit);
  await assert.rejects(
    saveBricksLog(f.pool, { ...build, setName: "different" }, owner, noAudit),
    { code: "CURATED_METADATA_CONFLICT" },
  );
  assert.equal(f.headers[0].set_name, build.setName);
});

test("preview and MDX recovery need no database or writable Chronicle", async () => {
  const result = await invokeBricksOperation("preview", build);
  assert.equal(result.database, "not-saved");
  assert.ok("mdx" in result && result.mdx?.includes('bricks="30732"'));
  assert.ok(
    bricksMdx({ ...build, setName: "{unsafe}<tag>&_" }).includes(
      "&#123;unsafe&#125;&#60;tag&#62;&#38;&#95;",
    ),
  );
  assert.deepEqual(safeBricksError(new Error("postgres://secret")), {
    error: "BRICKS_OPERATION_FAILED_READ_BEFORE_RETRY",
  });
});

test("runtime rejects test/skip/build modes and every unapproved URL before pool creation", () => {
  const url = new URL("postgresql://localhost");
  url.hostname = "fixture.neon.tech";
  url.username = "tullyelly_admin";
  url.pathname = "/tullyelly_db";
  const database = url.href;
  const env = { NODE_ENV: "production", DATABASE_URL: database };
  assert.doesNotThrow(() => assertBricksRuntimeEnvironment(env));
  for (const overrides of [
    { NODE_ENV: "test" },
    { SKIP_DB: "yes" },
    { E2E_MODE: "true" },
    { NEXT_E2E: "1" },
    { NEXT_PHASE: "phase-production-build" },
  ]) {
    assert.throws(
      () => assertBricksRuntimeEnvironment({ ...env, ...overrides }),
      { code: "UNSAFE_RUNTIME" },
    );
  }
  for (const value of [
    undefined,
    "invalid",
    database.replace("fixture.neon.tech", "fixture.example.com"),
    database.replace("tullyelly_admin", "neondb_owner"),
    database.replace("/tullyelly_db", "/neondb"),
  ]) {
    assert.throws(
      () => assertBricksRuntimeEnvironment({ ...env, DATABASE_URL: value }),
      { code: "WRONG_PRODUCTION_CONFIGURATION" },
    );
  }
});

test("owner policy is re-read, validates OS ownership, mode, symlinks and exact reviewed operation", async () => {
  const root = await mkdtemp(join(tmpdir(), "bricks-policy-"));
  const folder = join(root, "private");
  await mkdir(folder, { mode: 0o700 });
  const filename = join(folder, "policy.json");
  const policy = {
    enabled: true,
    ownerUid: process.getuid!(),
    ownerName: userInfo().username,
    envFile: "/existing/config",
    operationDigest: "a".repeat(64),
  };
  const options = { filename, digest: async () => "a".repeat(64) };
  try {
    await writeFile(filename, JSON.stringify(policy), { mode: 0o600 });
    assert.equal(
      (await authorizeBricksOwner(options)).ownerName,
      policy.ownerName,
    );
    await assert.rejects(authorizeBricksOwner({ ...options, uid: 9999 }), {
      code: "OWNER_ENABLEMENT_REQUIRED",
    });
    await assert.rejects(
      authorizeBricksOwner({ ...options, digest: async () => "b".repeat(64) }),
      { code: "OPERATION_REVIEW_REQUIRED" },
    );
    await chmod(filename, 0o644);
    await assert.rejects(authorizeBricksOwner(options), {
      code: "OWNER_ENABLEMENT_REQUIRED",
    });
    await chmod(filename, 0o600);
    await writeFile(filename, JSON.stringify({ ...policy, enabled: false }));
    await assert.rejects(authorizeBricksOwner(options), {
      code: "OWNER_ENABLEMENT_REQUIRED",
    });
    await rm(filename);
    await symlink(join(root, "missing"), filename);
    await assert.rejects(authorizeBricksOwner(options), {
      code: "OWNER_ENABLEMENT_REQUIRED",
    });
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("MCP exposes only typed tools, requires initialization, and reports sanitized errors", async () => {
  const handle = createBricksMcpHandler();
  assert.ok(
    "error" in (await handle({ jsonrpc: "2.0", id: 0, method: "tools/list" }))!,
  );
  await handle({
    jsonrpc: "2.0",
    id: 1,
    method: "initialize",
    params: { protocolVersion: "2025-11-25" },
  });
  const list = await handle({ jsonrpc: "2.0", id: 2, method: "tools/list" });
  assert.ok(JSON.stringify(list).includes("bricks_log_build"));
  assert.equal(JSON.stringify(list).includes('"sql"'), false);
  const response = await handle({
    jsonrpc: "2.0",
    id: 3,
    method: "tools/call",
    params: { name: "bricks_preview_build", arguments: build },
  });
  assert.ok(JSON.stringify(response).includes("not-saved"));
  const invalid = await handle({
    jsonrpc: "2.0",
    id: 4,
    method: "tools/call",
    params: { name: "bricks_log_build", arguments: { sql: "unsafe" } },
  });
  assert.ok(JSON.stringify(invalid).includes("INVALID_INPUT"));
});

test("the real stdio entrypoint is callable without a dev server and stdout contains only JSON-RPC", () => {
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
          { jsonrpc: "2.0", method: "notifications/initialized" },
          {
            jsonrpc: "2.0",
            id: 2,
            method: "tools/call",
            params: { name: "bricks_preview_build", arguments: build },
          },
        ]
          .map((message) => JSON.stringify(message))
          .join("\n") + "\n",
      encoding: "utf8",
      timeout: 30000,
    },
  );
  assert.ifError(child.error);
  assert.equal(child.status, 0, child.stderr);
  const messages = child.stdout
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line));
  assert.equal(messages.length, 2);
  assert.equal(messages[1].result.structuredContent.database, "not-saved");
});

test("configuration preparation prints a reviewable policy without requiring a connection file or enabling writes", () => {
  const child = spawnSync(
    process.execPath,
    [
      "--import",
      "tsx",
      "scripts/bricks-configure.ts",
      "prepare",
      "--connection-file",
      "/not-created/production.env",
    ],
    { encoding: "utf8", timeout: 30000 },
  );
  assert.ifError(child.error);
  assert.equal(child.status, 0, child.stderr);
  const result = JSON.parse(child.stdout);
  assert.equal(result.enabled, false);
  assert.equal(result.database, "not-connected");
  assert.equal(result.policy.envFile, "/not-created/production.env");
  assert.match(result.policy.operationDigest, /^[a-f0-9]{64}$/);
});

test("the actual save adapter honors the disable switch before opening a database", () => {
  const child = spawnSync(
    process.execPath,
    ["--import", "tsx", "scripts/bricks-log.ts", "save"],
    {
      input: JSON.stringify(build),
      encoding: "utf8",
      timeout: 30000,
      env: {
        ...process.env,
        NODE_ENV: "production",
        BRICKS_LOGGING_DISABLED: "true",
      },
    },
  );
  assert.ifError(child.error);
  assert.equal(child.status, 1);
  assert.deepEqual(JSON.parse(child.stdout), { error: "LOGGING_DISABLED" });
  assert.equal(child.stderr, "");
});
