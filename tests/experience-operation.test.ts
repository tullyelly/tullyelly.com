import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { executeFixture } from "../scripts/automation/experience-fixture";
import {
  installedProfile,
  checkEnrollment,
} from "../scripts/automation/profiles";
import type { ProtectedContext } from "../scripts/automation/engine";
import { outcomeSchema, resolveAction } from "../lib/experiences/capture";
const subject = randomUUID(),
  requestId = randomUUID();
const request = {
  operation: "experience.fixture.log.v1",
  requestId,
  input: { version: 1, collection: "lcs", subject, on: "2026-12-29", stop: 1 },
};
function model() {
  const receipts = new Map<string, { receipt: object; fact: object }>();
  const audits: object[] = [];
  const state = {
    lost: false,
    revoked: false,
    missing: false,
    attempts: 0,
    connections: 0,
    damaged: false,
  };
  const context: ProtectedContext = {
    development: true,
    authorize: async () => {},
    checkArtifact: async () => {},
    audit: (e) => audits.push(e),
    inspect: async () => ({}),
    async open() {
      state.connections++;
      let pending: (() => void) | undefined;
      return {
        async end() {
          pending = undefined;
        },
        async query(sql, values = []) {
          const [key, body, fingerprint] = values as string[];
          if (sql.includes("log_v1")) {
            state.attempts++;
            assert.equal(
              sql,
              "SELECT experience_fixture.log_v1($1::uuid,$2::jsonb,$3::text) AS result",
            );
            const data = JSON.parse(body),
              event = randomUUID();
            const receipt = {
              ok: true,
              fingerprint,
              outcome: "saved",
              result: {
                version: 1,
                actionId: key,
                event,
                on: data.on,
                revision: 1,
                changes: ["visit"],
                unresolved: [],
              },
            };
            const record = receipts.get(key) ?? {
              receipt,
              fact: { ...data, event },
            };
            pending = () => {
              if (!receipts.has(key)) receipts.set(key, record);
            };
            return { rows: [{ result: record.receipt }] };
          }
          if (sql.includes("commit_check"))
            return { rows: [{ ready: !state.revoked }] };
          if (sql.includes("read_v1")) {
            if (state.missing) throw Error("offline");
            const record = receipts.get(key);
            return {
              rows: [
                {
                  result:
                    record && state.damaged
                      ? { ...record, fact: { ...record.fact, stop: 9 } }
                      : (record ?? { receipt: null, fact: null }),
                },
              ],
            };
          }
          if (sql === "COMMIT" && pending) {
            pending();
            if (state.lost) throw Error("lost");
          }
          return { rows: [] };
        },
      };
    },
  };
  return { state, context, audits, receipts };
}
test("separate fixed profiles and expiry", () => {
  const a = installedProfile("bricks"),
    b = installedProfile("cardattack");
  for (const k of [
    "secret",
    "audit",
    "service",
    "launcher",
    "config",
    "api",
    "privateSchema",
  ] as const)
    assert.notEqual(a[k], b[k]);
  for (const invalid of ["__proto__", "fixture", "lcs", ""])
    assert.throws(() => installedProfile(invalid));
  for (const date of ["not a date", "2000-01-01"])
    assert.throws(() => checkEnrollment(date));
});
test("resolved visit, no Chronicle, lost reply, independent read and safe replay", async () => {
  const { context, state, audits, receipts } = model();
  const plan = resolveAction(
    {
      actionId: requestId,
      intent: "log",
      subject: "Three Stars",
      collection: "lcs",
      on: "yesterday",
      version: 1,
    },
    {
      subjects: [
        { id: subject, name: "Three Stars", collection: "lcs", aliases: [] },
      ],
      people: [],
      events: [],
      criteria: [],
    },
    new Date("2026-12-30T17:00Z"),
  );
  assert.equal(plan.state, "ready");
  assert.equal(plan.subjectId, subject);
  state.lost = true;
  const saved = await executeFixture(context, {
    ...request,
    input: { ...request.input, on: plan.on },
  });
  assert.equal(saved.persisted, true);
  assert.equal(state.attempts, 1);
  assert.equal(state.connections, 3);
  // Drafting happens later against a separately verified and approved projection.
  const { chooseSaved, draftPlan, experienceFindings } =
    await import("../scripts/experience-authoring.mjs");
  const result = outcomeSchema.parse(
    (saved.receipt as { result: unknown }).result,
  );
  const row = {
    id: result.event,
    on: result.on,
    collection: "lcs",
    revision: result.revision,
    name: "Three Stars",
    key: "three-stars",
    publishable: true,
    links: [],
  };
  const pending = chooseSaved([row], { state: "pending" });
  assert.equal(pending[0].id, result.event);
  const date = "2026-12-30";
  const source =
    '---\ndate: "2026-12-30"\ndraft: true\n---\nMy original text.\n';
  const input = { date, rows: [row], drafts: [{ date, draft: true, source }] };
  const preview = draftPlan({ ...input, expectedHash: undefined });
  const edited = draftPlan({
    ...input,
    edit: true,
    expectedHash: preview.sourceHash,
  });
  assert.ok(edited.merged?.includes(result.event));
  assert.deepEqual(experienceFindings(edited.merged, [row]), []);
  assert.equal(state.attempts, 1);
  state.lost = false;
  assert.deepEqual(await executeFixture(context, request), saved);
  assert.equal(receipts.size, 1);
  await assert.rejects(
    executeFixture(context, {
      ...request,
      input: { ...request.input, stop: 2 },
    }),
    /CONFLICT/,
  );
  await executeFixture(context, {
    ...request,
    requestId: randomUUID(),
    input: { ...request.input, stop: 2 },
  });
  assert.equal(Number(receipts.size), 2);
  assert.ok(!JSON.stringify(audits).includes(subject));
});
test("denials and uncertain outcomes never silently resubmit", async () => {
  const { context, state, receipts } = model();
  await assert.rejects(
    executeFixture({ ...context, development: false }, request),
  );
  await assert.rejects(executeFixture(context, { ...request, sql: "select" }));
  assert.equal(state.connections, 0);
  state.revoked = true;
  await assert.rejects(executeFixture(context, request), /REVOKED/);
  assert.equal(receipts.size, 0);
  state.revoked = false;
  state.lost = true;
  state.missing = true;
  await assert.rejects(executeFixture(context, request), /COMMIT_UNCERTAIN/);
  assert.equal(state.attempts, 2);
  state.lost = false;
  state.missing = false;
  state.damaged = true;
  await assert.rejects(executeFixture(context, request), /READBACK_MISMATCH/);
});
