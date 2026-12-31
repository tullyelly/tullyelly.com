/** @jest-environment node */
import { test } from "@jest/globals";
import assert from "node:assert/strict";
import { execFile, execFileSync } from "node:child_process";
import { promisify } from "node:util";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const script = join(process.cwd(), "scripts/jira-workflow.mjs");
const repository = "tullyelly/tullyelly.com";
const story = (key, epic = "WU-100") => ({
  key,
  parent: epic,
  epic,
  kind: "work",
});
const subtask = { ...story("WU-102"), parent: "WU-101", type: "subtask" };
const read = (path) => readFileSync(path, "utf8");
const write = (path, data) => writeFileSync(path, JSON.stringify(data));
const git = (cwd, ...args) =>
  execFileSync("git", args, { cwd, encoding: "utf8", stdio: "pipe" }).trim();

function sandbox(root) {
  const repo = join(root, "james"),
    remote = join(root, "origin.git");
  git(root, "init", "--bare", "-b", "main", remote);
  git(root, "init", "-b", "main", repo);
  git(repo, "config", "user.name", "Fixture");
  git(repo, "config", "user.email", "test@example.org");
  git(repo, "remote", "add", "origin", remote);
  git(repo, "commit", "--allow-empty", "-m", "base");
  git(repo, "push", "origin", "main");
  const base = git(repo, "rev-parse", "HEAD");
  const draft = join(repo, "draft.mdx");
  writeFileSync(draft, "staged");
  git(repo, "add", "draft.mdx");
  writeFileSync(draft, "still writing");
  writeFileSync(join(repo, "photo.webp"), "untracked");
  const snapshot = () => [
    git(repo, "write-tree"),
    git(repo, "status", "--porcelain"),
    read(draft),
    read(join(repo, "photo.webp")),
    git(repo, "rev-parse", "HEAD"),
  ];
  const initial = snapshot();
  function session(owner, items) {
    let cwd = repo;
    const input = join(root, owner + ".json");
    const run = (...args) =>
      execFileSync(process.execPath, [script, ...args], {
        cwd,
        encoding: "utf8",
        stdio: "pipe",
        env: { ...process.env, JIRA_OWNER: owner, RELEASE_APP_SLUG: "fixture" },
      }).trim();
    function call(command, evidence) {
      write(input, evidence);
      const result = run(command, input);
      return command === "review-section" ? result : JSON.parse(result);
    }
    const gitHere = (...args) => git(cwd, ...args);
    function claim(command = "start", extra = {}) {
      const result = call(command, {
        items,
        main: base,
        tip: null,
        head: gitHere("rev-parse", "HEAD"),
        branch: gitHere("branch", "--show-current"),
        merged: false,
        verifiedAt: new Date().toISOString(),
        ...extra,
      });
      if (result) cwd = result.checkout;
      return result;
    }
    function commit(key = items[0].key) {
      run(
        "commit",
        gitHere("rev-parse", "HEAD"),
        gitHere("write-tree"),
        "[" + key + "] fixture",
      );
      return gitHere("rev-parse", "HEAD");
    }
    return {
      owner,
      items,
      get cwd() {
        return cwd;
      },
      at(path) {
        cwd = path;
      },
      call,
      claim,
      commit,
      git: gitHere,
    };
  }
  return {
    repo,
    remote,
    base,
    session,
    assertDraft: () => assert.deepEqual(snapshot(), initial),
  };
}

// Derive the mock GitHub evidence from the pushed refs, not the proposed body.
function publish(s, base, number, file) {
  const branch = s.git("branch", "--show-current");
  const head = s.git("rev-parse", "HEAD");
  const plan = {
    head,
    base,
    rows: s.items.map(({ key }, index) =>
      index === 0
        ? {
            key,
            group: "Completed",
            scope: "Implement " + file,
            commit: head,
            files: [file],
            evidence: "Fixture assertions",
          }
        : { key, group: "Partial or blocked", scope: "Pending owner review" },
    ),
  };
  const body = s.call("review-section", { plan });
  s.git("push", "origin", "HEAD");
  const ref = "origin/" + branch;
  const pr = {
    number,
    branch,
    head: s.git("rev-parse", ref),
    author: "fixture[bot]",
    repo: repository,
    headRepo: repository,
    base: "main",
    baseSha: base,
    state: "open",
    draft: true,
    body,
    files: s.git("diff", "--name-only", base + "..." + ref).split("\n"),
    commits: s.git("rev-list", base + ".." + ref).split("\n"),
  };
  assert.deepEqual(pr.files, [file]);
  assert.deepEqual(pr.commits, [head]);
  assert.equal(
    s.git("log", "-1", "--format=%s", ref),
    "[" + s.items[0].key + "] fixture",
  );
  return { pr, plan };
}

test("parallel reviews survive a new day, a disputed claim, remote advancement and merge", async () => {
  const root = mkdtempSync(join(tmpdir(), "parallel-reviews-"));
  try {
    const { repo, remote, base, session, assertDraft } = sandbox(root);
    const a = session("first", [story("WU-101")]),
      b = session("second", [story("WU-103")]);
    const c = session("author", [
      { ...story("WU-201", "WU-200"), kind: "content" },
    ]);
    const sessions = [a, b, c],
      files = ["bricks.ts", "menu.ts", "content/chronicles/story.mdx"];
    for (const s of sessions) s.claim();
    assert.equal(
      new Set(sessions.map((s) => s.git("rev-parse", "--git-path", "index")))
        .size,
      3,
    );
    mkdirSync(join(c.cwd, "content/chronicles"), { recursive: true });
    await Promise.all(
      sessions.map(async (s, n) => {
        writeFileSync(join(s.cwd, files[n]), s.owner);
        await promisify(execFile)("git", ["add", files[n]], { cwd: s.cwd });
      }),
    );
    const privateFile = a.git("rev-parse", "--git-path", "jira-review.json");
    const yesterday = JSON.parse(read(privateFile));
    yesterday.verifiedAt = "2000-01-01T00:00:00Z";
    write(privateFile, yesterday);
    const other = session("intruder", a.items);
    assert.throws(() => other.claim(), /already claimed/);
    other.at(a.cwd);
    assert.throws(() => other.claim("resume"), /owner/);
    assert.throws(() => a.commit(), /stale/);
    const interrupted = a.git("write-tree");
    const resumed = session(a.owner, a.items);
    resumed.at(a.cwd);
    resumed.claim("resume");
    assert.equal(resumed.git("write-tree"), interrupted);
    assert.throws(() => a.commit("WU-103"), /keys/);
    // Model an in-flight approval at the original main. Record every ref
    // update on the disposable server, including transient changes.
    git(remote, "update-ref", "refs/releases/awaiting-approval", base);
    const log = join(remote, "updates");
    writeFileSync(
      join(remote, "hooks", "post-receive"),
      "#!/bin/sh\ncat >>updates\n",
      { mode: 0o755 },
    );
    const reviews = sessions.map((s, n) => {
      s.commit();
      assert.equal(s.git("ls-files", ".jira"), "");
      return publish(s, base, n + 1, files[n]);
    });
    assert.equal(new Set(reviews.map((r) => r.pr.branch)).size, 3);
    assert.equal(git(remote, "rev-parse", "main"), base);
    assertDraft();
    const [first, second] = reviews;
    const legacy = join(root, "legacy");
    git(repo, "worktree", "add", "-b", "epic/WU-300-legacy", legacy, base);
    git(legacy, "commit", "--allow-empty", "-m", "[WU-301] unpublished");
    git(legacy, "push", "origin", "HEAD");
    const old = session("legacy", [story("WU-301", "WU-300")]);
    old.at(legacy);
    const tip = old.git("rev-parse", "HEAD");
    writeFileSync(join(legacy, "unfinished"), "local");
    const legacyReview = {
      number: 4,
      branch: old.git("branch", "--show-current"),
      head: tip,
      state: "open",
    };
    const adopted = old.claim("adopt", { tip });
    assert.equal(adopted.branch, legacyReview.branch);
    assert.equal(adopted.checkout, legacy);
    old.claim("resume", { tip });
    assert.equal(old.git("rev-parse", "HEAD"), tip);
    assert.equal(read(join(legacy, "unfinished")), "local");
    // An independent clone advances only B. Never replace that commit or its local peer.
    const peer = join(root, "peer");
    git(root, "clone", "-b", second.pr.branch, remote, peer);
    git(
      peer,
      "-c",
      "user.name=Peer",
      "-c",
      "user.email=peer@example.org",
      "commit",
      "--allow-empty",
      "-m",
      "advance",
    );
    git(peer, "push", "origin", "HEAD");
    assert.throws(() => b.claim("resume", { tip: second.pr.head }), /remote/);
    b.git("fetch", "origin");
    assert.throws(
      () => b.claim("resume", { tip: git(peer, "rev-parse", "HEAD") }),
      /Reconcile/,
    );
    assert.equal(b.git("rev-parse", "HEAD"), second.pr.head);
    assert.equal(git(remote, "rev-parse", "main"), base);
    assert.equal(
      git(remote, "rev-parse", "refs/releases/awaiting-approval"),
      base,
    );
    const updates = read(log)
      .trim()
      .split("\n")
      .map((row) => row.split(" ")[2]);
    assert.deepEqual(updates, [
      ...reviews.map((r) => "refs/heads/" + r.pr.branch),
      "refs/heads/epic/WU-300-legacy",
      "refs/heads/" + second.pr.branch,
    ]);
    // Only after the simulated release ends does the fixture advance main.
    git(remote, "update-ref", "-d", "refs/releases/awaiting-approval", base);
    a.git("push", "origin", "HEAD:main");
    const merged = first.pr.head;
    const proof = { main: merged, tip: merged, mergedHead: merged };
    assert.equal(a.claim("finish", proof), null);
    assert.throws(() => a.claim("adopt", proof), /Merged/);
    const fresh = session("next", a.items);
    fresh.claim("start", { main: merged });
    assert.notEqual(fresh.cwd, a.cwd);
    assert.notEqual(fresh.git("branch", "--show-current"), first.pr.branch);
    assert.equal(fresh.git("rev-parse", "HEAD"), merged);
    assertDraft();
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}, 60000);

function jiraIssue(item) {
  return {
    ...item,
    type: item.type ?? "story",
    updated: "initial",
    status: "To Do",
    manual: false,
    closed: false,
    remaining: [],
    comments: [],
    transitions: ["In Progress", "BLOCKED", "Done", "To Do"].map((to, i) => ({
      id: String(i + 10),
      to,
    })),
    accepted: true,
    contested: false,
    rework: false,
    ownerWork: false,
    replacements: [],
    sprint: 7,
    fixVersion: "winter",
  };
}

test("one claimed subtask through owner handoff, ready review, recovery and integrated acceptance", () => {
  const root = mkdtempSync(join(tmpdir(), "review-lifecycle-"));
  try {
    const { repo, base, session, assertDraft } = sandbox(root);
    const partial = story("WU-201", "WU-200");
    const s = session("writer", [subtask, partial]);
    const child = jiraIssue(subtask);
    const parent = {
      ...jiraIssue(story("WU-101")),
      closed: true,
      status: "Done",
    };
    const epic = {
      ...jiraIssue(story("WU-100")),
      type: "epic",
      activeElsewhere: true,
    };
    const manual = { ...jiraIssue(partial), ownerWork: true };
    const issues = [child, parent, epic, manual];
    const operations = [];
    const common = {
      mode: "execute",
      authorized: true,
      owner: s.owner,
      actor: "fixture-account",
      key: child.key,
    };
    const handoffs = {
      [child.key]: {
        completed: "Both SQL files prepared.",
        request: "please validate development.",
        next: "check the result.",
        links: ["https://example.org/files"],
      },
      [epic.key]: {
        completed: "All selected reviews ready.",
        request: "please accept the integrated work.",
        next: "record your decision.",
        links: ["https://github.com/tullyelly/tullyelly.com/pull/1"],
        checklist: ["Confirm the reviewed change."],
      },
    };
    const receipts = {};
    let review;
    function readLive() {
      return structuredClone({
        complete: true,
        owner: s.owner,
        actor: common.actor,
        issues: review ? [child, manual] : [child, parent, epic],
        ...(review ? { pr: review.pr } : {}),
      });
    }
    const step = (event, extra = {}) =>
      s.call(review ? "review-step" : "status-step", {
        ...common,
        event,
        handoffs,
        receipts,
        plan: review?.plan,
        before: readLive(),
        live: readLive(),
        ...extra,
      });
    function apply(action) {
      const issue = issues.find((i) => i.key === action.key);
      operations.push(action);
      issue.updated = "revision-" + operations.length;
      if (action.kind === "transition") {
        assert.equal(
          issue.transitions.find((t) => t.to === action.destination).id,
          action.id,
        );
        issue.status = action.destination;
        issue.closed = action.destination === "Done";
        issue.automated = issue.closed;
        issue.managedBlock = action.destination === "BLOCKED";
        issue.statusChange = issue.updated;
      } else {
        assert.equal(action.kind, "comment");
        assert.equal(action.commentId, null);
        issue.comments.push({
          author: common.actor,
          id: String(operations.length),
          body: action.body,
          verified: true,
        });
      }
    }
    function verify(action) {
      const receipt = step("recover", { pending: action });
      assert.equal(receipt.kind, "verified");
      if (review && action.kind === "transition")
        receipts[action.key] = receipt;
    }
    function drain(event, mode = "execute") {
      for (let n = 0; n < 8; n++) {
        const action = step(event, { mode });
        if (!action) return;
        apply(action);
        verify(action);
      }
      assert.fail("Decisions failed to converge");
    }
    const refs = () => [
      git(repo, "show-ref"),
      git(repo, "worktree", "list", "--porcelain"),
      JSON.stringify(issues),
    ];
    const initial = refs();
    for (const mode of ["plan", "read-only-resume"]) {
      assert.equal(step("start", { mode }), null);
      assert.equal(s.call("review-step", { ...common, mode }), null);
    }
    assert.deepEqual(refs(), initial);
    s.claim();
    drain("start");
    assert.deepEqual(
      issues.map((i) => i.status),
      ["In Progress", "Done", "In Progress", "To Do"],
    );
    const comment = step("james");
    assert.match(comment.body, /please validate development/);
    apply(comment); // Timed out after the mock accepted the comment.
    verify(comment);
    drain("james");
    drain("james", "resume");
    assert.equal(child.comments.length, 1);
    assert.equal(child.status, "BLOCKED");
    assert.equal(epic.status, "In Progress");
    drain("resuming", "resume");
    assert.equal(child.status, "BLOCKED");
    child.resolved = true;
    drain("resuming", "resume");
    assert.equal(child.status, "In Progress");
    // Select only the subtask for the commit, keeping the full review claim.
    s.claim("resume", { items: [subtask] });
    writeFileSync(join(s.cwd, "feature.ts"), "change");
    s.git("add", "feature.ts");
    s.commit();
    review = publish(s, base, 1, "feature.ts");
    assert.equal(step("deliver", { mode: "deliver" }), null);
    review.pr.draft = false;
    const bot = review.pr.author;
    review.pr.author = "tullyelly";
    assert.throws(() => step("deliver"), /identity/);
    review.pr.author = bot;
    const before = readLive();
    child.manual = true;
    assert.throws(() => step("deliver", { before }), /changed/);
    assert.equal(step("deliver"), null);
    child.manual = false;
    const done = step("deliver", { mode: "deliver" });
    assert.equal(done.destination, "Done");
    assert.throws(() => verify(done), /Unconfirmed/);
    apply(done);
    verify(done);
    assert.equal(child.status, "Done");
    assert.equal(manual.status, "To Do");
    const saved = [
      refs(),
      operations.length,
      s.git("rev-parse", "HEAD"),
      read(s.git("rev-parse", "--git-path", "jira-review.json")),
    ];
    for (const mode of ["plan", "read-only-resume", "resume", "resume"]) {
      assert.equal(step("review", { mode }), null);
    }
    assert.deepEqual(
      [
        refs(),
        operations.length,
        s.git("rev-parse", "HEAD"),
        read(s.git("rev-parse", "--git-path", "jira-review.json")),
      ],
      saved,
    );
    review.pr.state = "closed";
    child.disposition = "unclaimed";
    child.replacements = [
      {
        verified: true,
        state: "merged",
        number: 2,
        head: base,
        equivalent: true,
      },
    ];
    assert.equal(step("review", { mode: "resume" }), null);
    child.replacements = [];
    drain("review", "resume");
    assert.equal(child.status, "To Do");
    // An authorized owner resumes abandoned work and publishes an equivalent replacement.
    review = undefined;
    drain("start", "resume");
    review = publish(s, base, 3, "feature.ts");
    review.pr.draft = false;
    drain("review", "deliver");
    assert.equal(child.status, "Done");
    child.rework = true;
    child.disposition = "active";
    review.plan.rows[0].group = "Partial or blocked";
    review.pr.body = s.call("review-section", { plan: review.plan });
    drain("review", "resume");
    assert.equal(child.status, "In Progress");
    child.rework = false;
    review.plan.rows[0].group = "Completed";
    review.pr.body = s.call("review-section", { plan: review.plan });
    drain("review", "deliver");
    assert.equal(child.status, "Done");
    review = undefined;
    assert.equal(step("acceptance"), null);
    Object.assign(epic, {
      integratedReady: true,
      activeElsewhere: false,
      onlyJames: true,
    });
    handoffs[epic.key].links = [
      "https://github.com/tullyelly/tullyelly.com/pull/3",
    ];
    drain("acceptance");
    drain("acceptance", "resume");
    assert.equal(epic.status, "BLOCKED");
    assert.equal(epic.comments.length, 1);
    assert.match(epic.comments[0].body, /pull\/3/);
    assert.match(epic.comments[0].body, /\[ \] Confirm/);
    assert.equal(parent.updated, "initial");
    assert.equal(manual.updated, "initial");
    assert.ok(
      operations.every(
        (a) =>
          !["sprint", "fixVersion", "assignee", "worklog"].some(
            (field) => field in a,
          ),
      ),
    );
    assert.ok(issues.every((i) => i.sprint === 7 && i.fixVersion === "winter"));
    assertDraft();
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}, 60000);
