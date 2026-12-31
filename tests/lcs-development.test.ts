import { Socket } from "node:net";
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { TLSSocket } from "node:tls";
import {
  lcsCandidate,
  requireDevelopmentPolicy,
  installedProfile,
} from "../scripts/automation/profiles";
import {
  requireLcsTls,
  lcsDevelopmentConnection,
  strictConnection,
} from "../scripts/automation/security";
import {
  executeLcsDevelopment,
  lcsEnvelope,
} from "../scripts/automation/lcs-development";
import { lcsCatalog } from "../scripts/automation/lcs-gate";
import type { ProtectedContext } from "../scripts/automation/engine";
const policy = {
  environment: "development",
  developmentProofEnabled: true,
  actorId: "3139edc3-2957-4804-aabc-814070eab5d2",
  expiresAt: new Date(Date.now() + 60000).toISOString(),
};
test("isolated development identity and finite owner permission", () => {
  assert.throws(() => installedProfile("lcs-dev"));
  for (const d of ["bricks", "cardattack"])
    for (const key of ["config", "secret", "service", "audit"] as const)
      assert.notEqual(lcsCandidate[key], installedProfile(d)[key]);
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
    user: "xp_lcs_runtime_dev",
    password: "x".repeat(20),
  };
  const pins = [createHash("sha256").update(secret.host).digest("hex")];
  const config = lcsDevelopmentConnection(secret, pins);
  assert.equal(config.enableChannelBinding, true);
  assert.deepEqual(config.ssl, {
    rejectUnauthorized: true,
    servername: secret.host,
    minVersion: "TLSv1.2",
  });
  for (const change of [
    { user: "xp_lcs_runtime_prod" },
    { user: "bricks_runtime_dev" },
    { host: "other.neon.tech" },
    { ssl: false },
    { connectionString: "override" },
  ])
    assert.throws(() =>
      lcsDevelopmentConnection({ ...secret, ...change }, pins),
    );
  assert.throws(() => strictConnection(secret, "development", pins));
  assert.throws(() => requireLcsTls({ encrypted: true, authorized: true }));
  const stream = new TLSSocket(new Socket());
  try {
    assert.throws(() => requireLcsTls(stream));
  } finally {
    stream.destroy();
  }
});
test("only strict health and LCS save envelopes cross the boundary", () => {
  for (const raw of [
    { operation: "health.v1", sql: "select" },
    { operation: "bricks.save.v1" },
    { operation: "card.lcs.save.v1", input: {} },
  ])
    assert.equal(lcsEnvelope.safeParse(raw).success, false);
  const request = {
    operation: "card.lcs.save.v1",
    requestId: randomUUID(),
    input: { on: "2026-12-28", stop: 1, subject: randomUUID(), venue: "hobby" },
  };
  assert.deepEqual(lcsEnvelope.parse(request), request);
  assert.equal(
    lcsEnvelope.safeParse({ ...request, actorId: randomUUID() }).success,
    false,
  );
});
test("health is gated, read only, redacted and closes on denial", async () => {
  const events: string[] = [];
  let verified = true;
  const context: ProtectedContext = {
    development: true,
    async authorize(write) {
      assert.equal(write, false);
      events.push("authorize");
    },
    async checkArtifact() {
      events.push("artifact");
    },
    audit(e) {
      events.push(String(e.outcome));
    },
    async inspect() {
      events.push("inspect");
      return {};
    },
    async open() {
      return {
        async end() {
          events.push("end");
        },
        async query(sql) {
          events.push(sql === lcsCatalog ? "catalog" : sql);
          if (sql === lcsCatalog) return { rows: [{ verified }] };
          if (sql.includes("health_v1"))
            return {
              rows: [
                {
                  result: {
                    operation: "card.lcs.save.v1",
                    database: "tullyelly_db",
                    branch: "br-crimson-fog-ae22ws22",
                    login: "xp_lcs_runtime_dev",
                    enabled: true,
                    expiresAt: policy.expiresAt,
                  },
                },
              ],
            };
          return { rows: [] };
        },
      };
    },
  };
  const request = { operation: "health.v1" };
  await assert.rejects(
    executeLcsDevelopment({ ...context, development: false }, request),
  );
  assert.deepEqual(events, []);
  assert.deepEqual(await executeLcsDevelopment(context, request), {
    ready: true,
    environment: "development",
  });
  assert.deepEqual(events, [
    "authorize",
    "artifact",
    "attempt",
    "BEGIN READ ONLY",
    "inspect",
    "catalog",
    "SELECT xp_lcs_api.health_v1() AS result",
    "authorize",
    "COMMIT",
    "verified",
    "end",
  ]);
  events.length = 0;
  verified = false;
  await assert.rejects(
    executeLcsDevelopment(context, request),
    /POLICY_MISMATCH/,
  );
  assert.deepEqual(events.slice(-2), ["catalog", "end"]);
});
