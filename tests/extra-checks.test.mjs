import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  mkdtempSync,
  writeFileSync,
  renameSync,
  unlinkSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { discover } from "../scripts/change-set.cjs";
import { planChanges } from "../scripts/extra-checks.mjs";
const plan = (paths, scope = "changed") =>
  planChanges(
    { paths, scope, base: "abc" },
    () => true,
    () => "/browser",
  );
test("mixed plans are literal and deduplicated", () => {
  const special = "app/search/menu/$(touch bad)\n.md";
  const p = plan([
    special,
    "components/collection/chart.tsx",
    "content/chronicle/images/x.webp",
    "scripts/check.mjs",
    "db/schema.sql",
  ]);
  const ids = p.checks.map((c) => c.id);
  assert.equal(ids.length, new Set(ids).size);
  for (const id of [
    "test:components",
    "charts",
    "facelift",
    "optimus",
    "lost",
    "test:reading:webkit",
    "node",
    "database",
    "docs:check",
    "format:check",
  ])
    assert.ok(ids.includes(id), id);
  assert.ok(!JSON.stringify(p.checks).includes("touch bad"));
  assert.equal(plan([], "empty").checks.length, 0);
  for (const x of [plan(["novel.xyz"]), plan([], "unknown")])
    assert.ok(x.uncertain && x.checks.length > ids.length);
});
test("read-only local and CI comparison includes both sides of moves", (t) => {
  const root = mkdtempSync(join(tmpdir(), "paths-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const git = (...args) =>
    execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
  const put = (file, data = file) => writeFileSync(join(root, file), data);
  git("init", "-q");
  git("config", "user.name", "Fixture");
  git("config", "user.email", "test@example.invalid");
  put(".gitignore", "ignored");
  for (const f of ["old", "remove", "edit"]) put(f);
  git("add", ".");
  git("commit", "-qm", "base");
  const base = git("rev-parse", "HEAD"),
    env = { FORMAT_CHECK_BASE: base };
  assert.equal(discover(root, env).scope, "empty");
  assert.equal(
    discover(root, { FORMAT_CHECK_BASE: "missing" }).scope,
    "unknown",
  );
  put("committed");
  git("add", ".");
  git("commit", "-qm", "next");
  renameSync(join(root, "old"), join(root, "new"));
  git("add", ".");
  unlinkSync(join(root, "remove"));
  put("edit", "changed");
  put("-a\nb");
  put("ignored", JSON.stringify({ pull_request: { base: { sha: base } } }));
  const before = git("status", "--porcelain");
  const local = discover(root, env);
  assert.deepEqual(local.paths, [
    "-a\nb",
    "committed",
    "edit",
    "new",
    "old",
    "remove",
  ]);
  assert.deepEqual(
    discover(root, {
      GITHUB_ACTIONS: "true",
      GITHUB_EVENT_NAME: "pull_request",
      GITHUB_EVENT_PATH: join(root, "ignored"),
      GITHUB_SHA: local.revision,
    }),
    local,
  );
  assert.equal(git("status", "--porcelain"), before);
});
