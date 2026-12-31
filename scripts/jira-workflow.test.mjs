import { promisify } from "node:util";
import { test } from "@jest/globals";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFile, execFileSync } from "node:child_process";
import { validate, chicagoDay } from "./jira-workflow.mjs";

const item = (key, kind = "work") => ({
  key,
  kind,
  parent: "WU-10",
  epic: "WU-10",
});
const bricks = item("WU-11"),
  other = item("WU-12"),
  story = {
    ...item("WU-13", "content"),
    type: "subtask",
    parent: "WU-99",
    epic: "WU-98",
  };
test("exact scope, ancestry, day and content paths", () => {
  const check = (
    items,
    message,
    path = "script",
    verifiedAt = new Date().toISOString(),
  ) =>
    validate({
      branch: "feature/a",
      context: { items, verifiedAt, branch: "feature/a" },
      message,
      paths: [path],
      day: chicagoDay(),
    });
  check([story], "[WU-13] Chronicle", "content/chronicles/a.mdx");
  assert.throws(
    () => check([story], "[WU-13] Chronicle", "content/chronicles/a.mdx.js"),
    /non-content/,
  );
  assert.throws(() => check([{ ...story, type: null }], "[WU-13] a"));
  assert.throws(() => check([bricks], "[WU-12] a"), /keys/);
  assert.throws(() => check([bricks], "[WU-11] a", "a", "2000-01-01"), /stale/);
  assert.throws(() => check([bricks, other], "[WU-11] [WU-12] a"), /scope/);
  check([bricks, other], "[WU-11] [WU-12] a\n\nWU-11: first\nWU-12: second");
});
test("linked claims isolate same-epic reviews and Chronicle drafts across remote movement and merge", async () => {
  const root = mkdtempSync(join(tmpdir(), "review-"));
  const script = join(process.cwd(), "scripts/jira-workflow.mjs");
  let owner = "session";
  const run = (cwd, cmd, ...args) =>
    execFileSync(cmd, args, {
      cwd,
      encoding: "utf8",
      env: { ...process.env, JIRA_OWNER: owner },
      stdio: "pipe",
    }).trim();
  const git = (cwd, ...args) => run(cwd, "git", ...args);
  const repo = join(root, "repo"),
    origin = join(root, "remote");
  try {
    git(root, "init", "--bare", "-b", "main", origin);
    git(root, "init", "-b", "main", repo);
    git(repo, "config", "user.name", "Fixture");
    git(repo, "config", "user.email", "test@example.org");
    git(repo, "remote", "add", "origin", origin);
    git(repo, "commit", "--allow-empty", "-m", "base");
    git(repo, "push", "origin", "main");
    writeFileSync(join(repo, "draft"), "untouched");
    git(repo, "add", "draft");
    const index = git(repo, "write-tree");
    const claim = (cwd, command, selected, extra = {}) => {
      const input = join(root, "input");
      writeFileSync(
        input,
        JSON.stringify({
          items: [selected],
          verifiedAt: new Date().toISOString(),
          main: git(repo, "rev-parse", "origin/main"),
          tip: null,
          head: git(cwd, "rev-parse", "HEAD"),
          branch: git(cwd, "branch", "--show-current"),
          merged: false,
          ...extra,
        }),
      );
      return run(cwd, "node", script, command, input);
    };
    const start = (i) => JSON.parse(claim(repo, "start", i));
    const raceFile = join(root, "race.json");
    writeFileSync(
      raceFile,
      JSON.stringify({
        items: [item("WU-14")],
        verifiedAt: new Date().toISOString(),
        main: git(repo, "rev-parse", "HEAD"),
        tip: null,
      }),
    );
    const results = await Promise.allSettled(
      ["one", "two"].map((id) =>
        promisify(execFile)("node", [script, "start", raceFile], {
          cwd: repo,
          env: { ...process.env, JIRA_OWNER: id },
        }),
      ),
    );
    assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
    assert.match(
      results.find((r) => r.status === "rejected").reason.message,
      /EEXIST|already claimed/,
    );
    const a = start(bricks);
    owner = "second";
    assert.throws(() => claim(a.checkout, "resume", bricks), /owner/);
    assert.throws(() => claim(a.checkout, "adopt", other), /claimed/);
    assert.throws(() => start(bricks), /already claimed/);
    const b = start(other),
      c = start(story);
    owner = "session";
    for (const [review, i, path] of [
      [a, bricks, "bricks"],
      [b, other, "tool"],
      [c, story, "content/chronicles/a.mdx"],
    ]) {
      const d = review.checkout;
      owner = review === a ? "session" : "second";
      run(d, "mkdir", "-p", "content/chronicles");
      writeFileSync(join(d, path), "work");
      git(d, "add", path);
      const head = git(d, "rev-parse", "HEAD"),
        tree = git(d, "write-tree");
      const commit = (h, t) =>
        run(d, "node", script, "commit", h, t, "[" + i.key + "] work");
      assert.throws(() => commit(head, "bad"), /advanced/);
      assert.throws(() => commit("bad", tree), /advanced/);
      commit(head, tree);
      assert.equal(git(d, "diff", "--name-only", "origin/main...HEAD"), path);
      git(d, "push", "origin", "HEAD");
    }
    assert.equal(index, git(repo, "write-tree"));
    assert.equal(readFileSync(join(repo, "draft"), "utf8"), "untouched");
    owner = "session";
    const d = a.checkout,
      tip = git(d, "rev-parse", "HEAD");
    assert.throws(() => claim(d, "resume", bricks), /remote/);
    claim(d, "resume", bricks, { tip });
    git(d, "push", "origin", "HEAD:main");
    git(repo, "fetch", "origin");
    assert.throws(() => claim(d, "resume", bricks, { tip }), /Reconcile/);
    claim(d, "finish", bricks, { tip, mergedHead: tip });
    assert.throws(() => claim(d, "adopt", bricks, { tip }), /Merged/);
    const fresh = start(bricks);
    assert.notEqual(fresh.branch, a.branch);
    assert.equal(git(fresh.checkout, "rev-parse", "HEAD"), tip);
    const next = fresh.checkout;
    writeFileSync(join(next, "bricks"), "new review");
    git(next, "commit", "-am", "[WU-11] Review edit");
    const upstream = join(root, "upstream");
    git(root, "clone", origin, upstream);
    writeFileSync(join(upstream, "bricks"), "main edit");
    git(
      upstream,
      "-c",
      "user.name=Fixture",
      "-c",
      "user.email=test@example.org",
      "commit",
      "-am",
      "upstream",
    );
    git(upstream, "push", "origin", "main");
    git(next, "fetch", "origin");
    assert.throws(() => git(next, "rebase", "origin/main"), /conflict/i);
    const message = join(root, "message");
    writeFileSync(message, "[WU-11] Review edit");
    run(next, "node", script, "check", message);
    owner = "outsider";
    assert.throws(() => run(next, "node", script, "check", message), /owner/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}, 30000);
