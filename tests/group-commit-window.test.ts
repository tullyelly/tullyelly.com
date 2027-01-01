// Offline only. Pending facts belong to one session until the simulated COMMIT.
import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { ProtectedContext } from "../scripts/automation/engine";
import { executeExperiences } from "../scripts/automation/experiences-development";
import {
  inspectGroup,
  groupInspection,
} from "../scripts/automation/group-inspect";
import { requireDevelopmentPolicy } from "../scripts/automation/profiles";
import {
  pilotSql,
  pilot,
  type Pilot,
} from "../scripts/automation/writer-groups";

type Fault =
  | "expire-before"
  | "expire-after"
  | "rotate"
  | "guard"
  | "lost"
  | "absent"
  | "absent-twice"
  | "unknown"
  | "mismatch";

function rehearse(operation: Pilot, fault: Fault) {
  const sql = pilotSql[operation],
    approval = randomUUID(),
    requestId = randomUUID();
  const deadline = Date.parse("2027-03-01T00:00:00Z");
  let now = deadline - 1;
  const policy = {
    environment: "development",
    developmentProofEnabled: true,
    actorId: "3139edc3-2957-4804-aabc-814070eab5d2",
    expiresAt: new Date(deadline).toISOString(),
  };
  const events: unknown[] = [];
  const calls: unknown[][] = [];
  let committed: Record<string, unknown> | null = null;
  let reads = 0,
    rollbacks = 0,
    commits = 0;
  const context: ProtectedContext = {
    development: true,
    async checkArtifact() {},
    async authorize() {
      requireDevelopmentPolicy(policy, now);
    },
    audit(event) {
      events.push(event.outcome);
    },
    inspect(db) {
      return inspectGroup(db, operation, approval);
    },
    async open() {
      let pending: Record<string, unknown> | null = null;
      let readOnly = false,
        closed = false;
      return {
        async end() {
          closed = true;
        },
        async query(query, args) {
          assert.equal(closed, false);
          if (query === "BEGIN READ ONLY") readOnly = true;
          else if (query === groupInspection)
            return { rows: [{ trusted: true }] };
          else if (query === sql.ready)
            return {
              rows: [
                {
                  approval:
                    pending && fault === "rotate" ? randomUUID() : approval,
                },
              ],
            };
          else if (query === sql.save) {
            assert.ok(!readOnly && !committed && args);
            calls.push(args);
            pending = {
              ok: true,
              requestId,
              id: randomUUID(),
              on: "2027-02-28",
              lot: null,
              outcome: "saved",
              fingerprint: args[2],
            };
            if (fault === "expire-before") now = deadline;
            return { rows: [{ result: pending }] };
          } else if (query === sql.commit) {
            assert.ok(pending);
            return {
              rows: [
                {
                  allowed:
                    fault !== "guard" && args?.[1] === pending.fingerprint,
                },
              ],
            };
          } else if (query === sql.read) {
            assert.ok(readOnly && !pending);
            reads++;
            if (fault === "unknown") throw Error("NO_READ");
            return {
              rows: [
                {
                  receipt: committed,
                  verified: !!committed && fault !== "mismatch",
                },
              ],
            };
          } else if (query === "ROLLBACK") {
            rollbacks++;
            pending = null;
          } else if (query === "COMMIT" && !readOnly) {
            assert.ok(pending);
            commits++;
            if (
              fault === "absent-twice" ||
              (fault === "absent" && commits === 1)
            )
              throw Error("LOST");
            committed = pending;
            if (fault === "expire-after") now = deadline;
            if (fault === "lost" || fault === "unknown") throw Error("LOST");
          } else if (!/^(BEGIN$|COMMIT$|SET LOCAL )/.test(query))
            throw Error("UNEXPECTED_SQL");
          return { rows: [] };
        },
      };
    },
  };
  const result = executeExperiences(context, {
    operation,
    requestId,
    input: {
      on: "2027-02-28",
      stop: 1,
      subject: randomUUID(),
      ...(operation === "card.lcs.save.v1"
        ? { venue: "hobby" }
        : { state: "WI", citySlug: "menasha" }),
    },
  });
  return {
    result,
    events,
    calls,
    state: () => ({ committed: !!committed, reads, rollbacks, commits }),
  };
}

for (const op of pilot.options) {
  for (const [fault, error] of [
    ["expire-before", /GROUP_DEVELOPMENT_POLICY/],
    ["rotate", /OPERATION_DISABLED/],
    ["guard", /GROUP_COMMIT_DENIED/],
  ] as const) {
    test(op + " rolls back on " + fault, async () => {
      const r = rehearse(op, fault);
      await assert.rejects(r.result, error);
      assert.deepEqual(r.events, ["attempt", "rolled-back"]);
      assert.deepEqual(r.state(), {
        committed: false,
        reads: 0,
        rollbacks: 1,
        commits: 0,
      });
    });
  }
  for (const fault of ["lost", "absent"] as const) {
    test(op + " reconciles " + fault + " commit before replay", async () => {
      const r = rehearse(op, fault);
      assert.equal((await r.result).database, "saved");
      assert.equal(r.calls.length, fault === "lost" ? 1 : 2);
      if (fault === "absent") assert.deepEqual(r.calls[0], r.calls[1]);
      assert.deepEqual(r.state(), {
        committed: true,
        reads: 2,
        rollbacks: 0,
        commits: r.calls.length,
      });
      assert.deepEqual(r.events, ["attempt", "commit-uncertain", "verified"]);
    });
  }
  for (const [fault, error] of [
    ["unknown", /COMMIT_UNCERTAIN_READ_UNAVAILABLE/],
    ["expire-after", /COMMITTED_READBACK_UNAVAILABLE/],
    ["mismatch", /COMMITTED_READBACK_UNAVAILABLE/],
    ["absent-twice", /SAVE_UNRESOLVED/],
  ] as const) {
    test(op + " never reports verified on " + fault, async () => {
      const r = rehearse(op, fault);
      await assert.rejects(r.result, error);
      assert.ok(!r.events.includes("verified"));
      assert.equal(r.calls.length, fault === "absent-twice" ? 2 : 1);
      assert.equal(r.state().committed, fault !== "absent-twice");
    });
  }
}
