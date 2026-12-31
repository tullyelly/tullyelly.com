/** @jest-environment node */
import { test } from "@jest/globals";
import assert from "node:assert/strict";
import { statusStep } from "./jira-status.mjs";
const claim = {
  owner: "writer",
  items: [{ key: "WU-3", parent: "WU-2", epic: "WU-1" }],
};
const details = {
  completed: "Prepared both files.",
  request: "please validate development in DataGrip.",
  next: "verify readback.",
  checklist: ["Verify the integrated review."],
  links: ["https://github.com/tullyelly/tullyelly.com/pull/123"],
};
function fixture() {
  const issues = ["WU-3", "WU-2", "WU-1"].map((key, i, keys) => ({
    key,
    parent: keys[i + 1],
    manual: false,
    closed: false,
    status: "To Do",
    updated: "initial",
    comments: [],
    transitions: [
      { id: "71", to: "BLOCKED" },
      { id: "88", to: "In Progress" },
    ],
  }));
  const jira = { owner: "writer", actor: "actor", complete: true, issues };
  const read = () => structuredClone(jira);
  const step = (event, extra = {}) =>
    statusStep(
      {
        mode: "execute",
        authorized: true,
        key: "WU-3",
        actor: "actor",
        owner: "writer",
        event,
        before: read(),
        live: read(),
        handoffs: Object.fromEntries(issues.map((i) => [i.key, details])),
        ...extra,
      },
      claim,
    );
  const writes = [];
  function apply(action) {
    const issue = issues.find((i) => i.key === action.key);
    writes.push(action);
    if (action.kind === "comment") {
      issue.comments = [
        {
          id: action.commentId ?? "42",
          body: action.body,
          author: jira.actor,
          verified: true,
        },
      ];
    } else {
      issue.status = action.destination;
      issue.managedBlock = issue.status === "BLOCKED";
    }
    issue.updated = "revision-" + writes.length;
  }
  function run(event) {
    for (let n = 0; n < 10; n++) {
      const action = step(event);
      if (!action) return;
      apply(action);
      assert.equal(step(event, { pending: action }).kind, "verified");
    }
    assert.fail("did not converge");
  }
  return { issues, jira, step, writes, run, read, apply };
}
test("read-only requests, unauthorized execution and ordinary waits make no writes", () => {
  for (const mode of [
    "plan",
    "preview",
    "investigate",
    "status",
    "read-only-resume",
  ])
    assert.equal(statusStep({ mode, authorized: true }, null), null);
  const f = fixture();
  assert.equal(f.step("start", { authorized: false }), null);
  for (const event of ["ci", "contention", "review", "queued"]) f.run(event);
  assert.deepEqual(f.writes, []);
});
test("starts only the owned subtask and open ancestors, using live destinations", () => {
  const f = fixture();
  f.issues[1].closed = true;
  f.run("start");
  f.run("start");
  assert.deepEqual(
    f.writes.map((a) => [a.key, a.id]),
    [
      ["WU-3", "88"],
      ["WU-1", "88"],
    ],
  );
  assert.throws(() => f.step("start", { key: "WU-4" }), /selection/);
  f.issues[0].parent = "WU-9";
  assert.throws(() => f.step("start"), /hierarchy/);
});
test("one handoff survives timeout, repetition, changed request and verified resume", () => {
  const f = fixture();
  f.run("start");
  f.issues[1].activeElsewhere = true;
  const pending = f.step("james");
  assert.throws(() => f.step("james", { pending }), /Unconfirmed/);
  f.apply(pending);
  assert.equal(f.step("james", { pending }).kind, "verified");
  f.run("james");
  f.run("james");
  assert.equal(f.writes.length, 5);
  assert.equal(f.writes.at(-1).id, "71");
  assert.deepEqual(
    f.issues.map((i) => i.status),
    ["BLOCKED", "In Progress", "In Progress"],
  );
  const edit = f.step("james", {
    handoffs: { "WU-3": { ...details, request: "please confirm the result." } },
  });
  assert.equal(edit.commentId, "42");
  f.apply(edit);
  assert.equal(f.step("resuming", { mode: "resume" }), null);
  f.issues[0].resolved = true;
  assert.equal(f.step("start"), null);
  f.run("resuming");
  assert.equal(f.issues[0].status, "In Progress");
});
test("two writers, human edits, disputed blocks and missing routes fail safely", () => {
  const f = fixture();
  const before = f.read();
  f.apply(f.step("start"));
  assert.throws(() => f.step("start", { before }), /changed/);
  assert.throws(() => f.step("start", { owner: "second" }), /actor/);
  assert.throws(() => f.step("start", { actor: "another" }), /actor/);
  f.issues[0].transitions = [];
  f.apply(f.step("james"));
  assert.throws(() => f.step("james"), /unique/);
  f.issues[0].comments[0].verified = false;
  assert.throws(() => f.step("james"), /Reconcile/);
  Object.assign(f.issues[0], {
    status: "BLOCKED",
    resolved: true,
    managedBlock: false,
  });
  assert.equal(f.step("resuming"), null);
  f.issues[0].manual = true;
  assert.equal(f.step("james"), null);
});
test("only remaining owner dependencies propagate and acceptance never closes the epic", () => {
  const f = fixture();
  Object.assign(f.issues[1], { onlyJames: true, activeElsewhere: false });
  f.run("james");
  assert.deepEqual(
    f.issues.map((i) => i.status),
    ["BLOCKED", "BLOCKED", "To Do"],
  );
  assert.equal(f.step("acceptance"), null);
  Object.assign(f.issues[2], {
    onlyJames: true,
    integratedReady: true,
    activeElsewhere: false,
  });
  f.run("acceptance");
  f.run("acceptance");
  assert.equal(f.issues[2].status, "BLOCKED");
  assert.equal(f.issues[2].comments.length, 1);
  assert.match(f.issues[2].comments[0].body, /pull\/123/);
  assert.ok(f.writes.every((a) => a.destination !== "Done"));
});

test("incomplete readback and ambiguous destinations never authorize a retry", () => {
  const f = fixture();
  const pending = f.step("start");
  f.apply(pending);
  assert.equal(f.step("start", { pending }).kind, "verified");
  assert.throws(
    () => f.step("start", { pending, live: { ...f.read(), complete: false } }),
    /hierarchy/,
  );
  f.issues[1].transitions.push({ id: "42", to: "In Progress" });
  assert.throws(() => f.step("start"), /unique/);
  f.issues[1].transitions = [{ to: "In Progress", resolveByDestination: true }];
  assert.equal(f.step("start").id, null);
});
