/** @jest-environment node */
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { test } from "@jest/globals";
import assert from "node:assert/strict";
import { reviewStep, reviewSection } from "./jira-review.mjs";

const bot = "fixture[bot]",
  head = "a".repeat(40),
  base = "b".repeat(40);
const story = (key, epic = "WU-1667", parent = epic) => ({ key, parent, epic });
function fixture(scope = [story("WU-1668")]) {
  const claim = { scope, branch: "feature/search", owner: "session" };
  const files = scope.map((i) => i.key + ".ts");
  const diff = { head, files, commits: [head], touched: { [head]: files } };
  const plan = {
    base,
    head,
    rows: scope.map(({ key }, i) => ({
      key,
      group: "Completed",
      scope: "Selected acceptance " + i,
      evidence: "Review test " + i,
      commit: head,
      files: [files[i]],
    })),
  };
  const section = () => reviewSection(plan, claim, diff);
  const pr = {
    number: 815,
    author: bot,
    repo: "tullyelly/tullyelly.com",
    headRepo: "tullyelly/tullyelly.com",
    base: "main",
    branch: claim.branch,
    head,
    baseSha: base,
    files,
    commits: [head],
    draft: false,
    state: "open",
    body: section(),
  };
  const issues = scope.map((i) => ({
    ...i,
    type: i.epic === i.parent ? "story" : "subtask",
    manual: false,
    contested: false,
    ownerWork: false,
    accepted: true,
    status: "In Progress",
    rework: false,
    updated: "initial",
    remaining: [],
    comments: [],
    replacements: [],
    transitions: ["Done", "In Progress", "To Do", "BLOCKED"].map((to, n) => ({
      to,
      id: String(n + 1),
    })),
  }));
  const live = {
    actor: "account",
    owner: claim.owner,
    complete: true,
    issues,
    pr,
  };
  const receipts = {};
  const step = (extra = {}) =>
    reviewStep(
      {
        mode: "deliver",
        authorized: true,
        actor: live.actor,
        owner: claim.owner,
        plan,
        before: JSON.parse(JSON.stringify(live)),
        live,
        receipts,
        ...extra,
      },
      claim,
      diff,
      bot,
    );
  const apply = (pending) => {
    const issue = issues.find((i) => i.key === pending.key);
    issue.status = pending.destination;
    issue.updated += ".";
    issue.automated = true;
    receipts[issue.key] = step({ pending });
  };
  return {
    claim,
    diff,
    pr,
    plan,
    issues,
    live,
    receipts,
    section,
    step,
    apply,
  };
}

test("#815 closes six assessed children once, resuming after a partial Jira failure", () => {
  const f = fixture(
    Array.from({ length: 6 }, (_, n) => story("WU-" + (1668 + n))),
  );
  for (const issue of f.issues) {
    const action = f.step({ mode: "resume" });
    assert.equal(action.key, issue.key);
    assert.equal(action.destination, "Done");
    assert.throws(() => f.step({ pending: action }), /Unconfirmed/);
    f.apply(action);
  }
  assert.equal(f.step(), null);
  assert.equal(f.step({ mode: "execute" }), null);
  assert.equal(Object.keys(f.receipts).length, 6);
});

test("#817 mixed epics keep the physical row open despite a Chronicle marker", () => {
  const f = fixture([story("WU-1668"), story("WU-1422", "WU-1419")]);
  f.pr.number = 817;
  f.issues[1].ownerWork = true;
  f.plan.rows[1].group = "Partial or blocked";
  f.plan.rows[1].scope = "Chronicle marker only";
  f.plan.rows.push({
    key: "WU-1419",
    group: "Reference only",
    scope: "Context",
  });
  f.pr.body = f.section();
  assert.match(f.pr.body, /Partial or blocked\n- WU-1422/);
  f.apply(f.step());
  assert.equal(f.step(), null);
  f.plan.rows[1].group = "Completed";
  f.pr.body = f.section();
  assert.equal(f.step(), null);
});

test("verify the subtask first, re-read remaining work and preserve human decisions", () => {
  const f = fixture([story("WU-1"), story("WU-2", "WU-1667", "WU-1")]);
  const a = f.step();
  assert.equal(a.key, "WU-2");
  f.apply(a);
  f.issues[0].remaining = ["WU-4"];
  assert.equal(f.step(), null);
  f.issues[0].remaining = [];
  f.issues[0].manual = true;
  assert.equal(f.step(), null);
  f.issues[0].manual = false;
  assert.equal(f.step().key, "WU-1");
  f.issues[1].parent = "WU-42";
  assert.throws(() => f.step(), /hierarchy/);
});

test("draft updates, failed publication and read-only modes never close issues", () => {
  const f = fixture();
  for (const mode of ["plan", "status", "read-only-resume", "preview"])
    assert.equal(f.step({ mode }), null);
  assert.equal(f.step({ authorized: false }), null);
  f.pr.draft = true;
  assert.equal(f.step(), null);
  f.pr.draft = false;
  f.pr.state = "failed";
  assert.equal(f.step(), null);
  f.pr.state = "open";
  assert.equal(f.step().destination, "Done");
});

test("stale, ambiguous, forged or absent evidence fails closed", () => {
  for (const change of [
    { author: "person" },
    { repo: "fork" },
    { headRepo: "fork" },
    { branch: "another" },
    { base: "staging" },
    { head: base },
    { commits: [] },
    { files: [] },
    { body: "Done WU-1668" },
  ]) {
    const f = fixture();
    Object.assign(f.pr, change);
    assert.throws(() => f.step(), /Reconcile/);
  }
  const f = fixture();
  assert.throws(() => f.step({ before: {} }), /changed/);
  assert.throws(() => f.step({ owner: "outsider" }), /ownership/);
  f.plan.rows[0].files = ["unknown"];
  assert.throws(f.section, /changed files/);
  f.plan.rows = [];
  assert.throws(f.section, /mapping/);
});

test("abandoned review with an equivalent merged replacement stays Done", () => {
  const f = fixture();
  f.apply(f.step());
  f.pr.state = "closed";
  const issue = f.issues[0];
  issue.disposition = "unclaimed";
  issue.replacements = [
    {
      state: "merged",
      verified: true,
      equivalent: true,
      number: 816,
      head: base,
    },
  ];
  assert.equal(f.step(), null);
  issue.replacements = [];
  assert.equal(f.step().destination, "To Do");
  issue.manual = true;
  assert.equal(f.step(), null);
  issue.manual = false;
  assert.equal(f.step({ receipts: {} }), null);
  issue.updated = "human edit";
  assert.equal(f.step(), null);
});

test("changed scope reopens only verified rework, including the James handoff path", () => {
  const f = fixture([story("WU-1"), story("WU-2")]);
  f.issues[1].statusChange = "history-entry";
  f.apply(f.step());
  f.apply(f.step());
  const issue = f.issues[1];
  issue.rework = true;
  issue.disposition = "active";
  assert.throws(() => f.step(), /stale completion/);
  f.plan.rows[1].group = "Partial or blocked";
  f.pr.body = f.section();
  assert.equal(f.step().key, "WU-2");
  assert.equal(f.step().destination, "In Progress");
  issue.disposition = "james";
  const args = {
    handoffs: {
      "WU-2": {
        completed: "Files prepared.",
        request: "please validate.",
        next: "verify readback.",
      },
    },
  };
  const comment = f.step(args);
  assert.equal(comment.kind, "comment");
  issue.comments.push({
    id: "42",
    author: "account",
    body: comment.body,
    verified: true,
  });
  issue.updated = "comment added";
  assert.equal(f.step({ ...args, pending: comment }).operation, "comment");
  assert.equal(f.step(args).destination, "BLOCKED");
});

test("real review files must belong to their mapped commit, not just the same PR", () => {
  const cwd = mkdtempSync(join(tmpdir(), "jira-review-"));
  const git = (...args) =>
    execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
  const moduleUrl = pathToFileURL(
    join(process.cwd(), "scripts/jira-review.mjs"),
  ).href;
  try {
    git("init", "-q");
    git("config", "user.name", "Fixture");
    git("config", "user.email", "test@example.org");
    git("commit", "--allow-empty", "-m", "base");
    const base = git("rev-parse", "HEAD");
    const add = (file) => {
      writeFileSync(join(cwd, file), "Review evidence");
      git("add", file);
      git("commit", "-m", "[WU-1668] Incidental mention");
      return git("rev-parse", "HEAD");
    };
    const first = add("field.ts"),
      second = add("other.ts");
    const f = fixture();
    const plan = {
      base,
      head: second,
      rows: [{ ...f.plan.rows[0], commit: first, files: ["field.ts"] }],
    };
    const inspect = () =>
      JSON.parse(
        execFileSync(
          process.execPath,
          [
            "--input-type=module",
            "-e",
            "import {inspectReview} from " +
              JSON.stringify(moduleUrl) +
              ";console.log(JSON.stringify(inspectReview(JSON.parse(process.argv[1]))))",
            JSON.stringify(plan),
          ],
          { cwd, encoding: "utf8", stdio: "pipe" },
        ),
      );
    const diff = inspect();
    assert.match(
      reviewSection(plan, f.claim, diff),
      /field|Selected acceptance/,
    );
    plan.rows[0].files = ["other.ts"];
    assert.throws(() => reviewSection(plan, f.claim, diff), /changed files/);
    plan.head = first;
    assert.throws(inspect, /Refresh review revisions/);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});

test("Jira Cloud link definitions after the exact section are metadata only", () => {
  const f = fixture();
  const footer =
    "\n\n[WU-1668]: https://tullyelly.atlassian.net/browse/WU-1668?atlOrigin=example";
  f.pr.body = "Review\n\n" + f.section() + footer;
  assert.equal(f.step().destination, "Done");
  for (const suffix of [
    footer + "\n- WU-99",
    footer.replace("tullyelly.", "other."),
    footer.replace("/WU-1668", "/WU-99"),
    footer.replaceAll("WU-1668", "WU-99"),
    footer + footer,
  ]) {
    f.pr.body = f.section() + suffix;
    assert.throws(() => f.step(), /Reconcile/);
  }
});
