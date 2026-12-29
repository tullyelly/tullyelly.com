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
import { runExtras } from "../scripts/run-extras.mjs";
test("reports gaps and interrupts without emitting command output", async () => {
  const signal = new AbortController().signal;
  const preview = () => plan(["app/menu/page.tsx", "components/search.tsx"]);
  const calls = [];
  const report = await runExtras(
    signal,
    async (id, tool, args, started, env) => {
      assert.equal(env.SKIP_DB, "true");
      calls.push(id);
      return { status: id === "prepare:content" ? 1 : 0, stdout: "PRIVATE" };
    },
    preview,
  );
  assert.equal(report.outcome, "failed");
  assert.ok(!JSON.stringify(report).includes("PRIVATE"));
  assert.equal(calls.filter((id) => id === "prepare:content").length, 1);
  assert.ok(!calls.includes("test:e2e"));
  assert.equal(
    report.results.find((r) => r.id === "facelift").status,
    "skipped",
  );
  for (const [result, status] of [
    [{ signal: "SIGINT" }, "interrupted"],
    [{ code: "ENOENT" }, "missing"],
    [{ status: 0 }, "passed"],
  ]) {
    const r = await runExtras(
      signal,
      async () => result,
      () => plan(["docs/sample.md"]),
    );
    assert.equal(r.results[0].status, status);
  }
  let revision = 0;
  assert.equal(
    (
      await runExtras(
        signal,
        async () => ({ status: 0 }),
        () => ({ ...preview(), revision: revision++ }),
      )
    ).stale,
    true,
  );
});
import { readRun, scopeReport } from "../scripts/report-coverage.mjs";
test("selected coverage distinguishes excluded, new and removed paths", () => {
  const zero = { total: 0, pct: "Unknown" };
  const summary = {
    total: { lines: zero, branches: zero, functions: zero, statements: zero },
    "lib/a.ts": { lines: { total: 2, covered: 1 } },
  };
  const data = scopeReport(
    summary,
    "SF:lib/a.ts\nDA:2,0\nend_of_record",
    {
      scope: "changed",
      paths: [
        "lib/old.ts",
        "lib/new.ts",
        "lib/no.ts",
        "lib/a.ts",
        "docs/file.md",
      ],
    },
    ["lib/**/*.ts", "!lib/no.ts"],
    [],
    (path) => path !== "lib/old.ts",
  );
  assert.equal(data.metrics.lines, null);
  assert.deepEqual(data.uncovered[0].lines, [2]);
  assert.deepEqual(data.excluded, ["lib/no.ts"]);
  assert.deepEqual(data.missing, ["lib/new.ts"]);
  assert.deepEqual(data.deleted, ["lib/old.ts"]);
  assert.equal(data.files, 1);
});
test("stale or missing files cannot establish coverage", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "coverage-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  assert.throws(() => readRun(Date.now(), dir));
  for (const file of ["coverage-summary.json", "lcov.info"])
    writeFileSync(join(dir, file), "{}");
  assert.throws(() => readRun(Date.now() + 60000, dir), /stale/);
});
import {
  stablePosition,
  checkReturn,
} from "../scripts/navigation-assertion.mjs";
test("late drift resets readiness and still fails delayed media tolerance", async () => {
  let ms = 0;
  const before = { y: 10, focused: true, visible: true };
  const after = await stablePosition(
    () => ({ ...before, y: ms >= 600 ? 19 : 10 }),
    (n) => {
      ms += n;
    },
  );
  assert.equal(ms, 1200);
  assert.throws(() => checkReturn(before, after, true), /drift/);
  await assert.rejects(
    stablePosition(
      () => ({ y: ms++ }),
      () => {},
    ),
    /settle/,
  );
});
import {
  parseDoc,
  checkLinks,
  checkTable,
} from "../scripts/docs-validation.mjs";
import { readFileSync } from "node:fs";
test("relative and local anchors handle duplicates, markup, UTF-8 and explicit IDs", () => {
  const doc = parseDoc(
    '# **Résumé** and `code`\n# Résumé and code\n<a name="named"></a>\n\n[a](#r%C3%A9sum%C3%A9-and-code-1) [b](validation.md#named)\n\n```md\n[x](#broken)\n```\n',
  );
  const check = (d) => checkLinks("docs/validation.md", d, () => doc);
  assert.deepEqual(check(doc), []);
  assert.deepEqual(check(parseDoc("[x](validation.md#broken)")), [
    "docs/validation.md: missing anchor validation.md#broken",
  ]);
});
test("guide roles match baseline, extra commands and browser selectors", () => {
  const source = readFileSync("docs/validation.md", "utf8");
  const { scripts } = JSON.parse(readFileSync("package.json", "utf8"));
  const check = (s, commands = scripts) =>
    checkTable(s, commands, ["optimus", "reading-return"]);
  assert.deepEqual(check(source), []);
  for (const [from, to] of [
    ["test:components", "lint"],
    ["verify:agent", "test:components"],
    ["test:reading", "test:renamed"],
    ["--project optimus", "--project gone"],
  ])
    assert.ok(check(source.replace(from, to)).length, from);
  assert.ok(
    check(source, {
      ...scripts,
      "test:reading": "playwright test --project missing",
    }).length,
  );
});
import { renderReview } from "../scripts/review-summary.mjs";
import {
  sourceValidationStages,
  applicationBuildStages,
} from "../scripts/validation-stages.mjs";
const stamp = { revision: "a".repeat(40), clean: true, run: "123" };
const stage = (label) => ({
  event: "stage",
  label,
  outcome: "success",
  durationMs: 1250,
});
const render = (items, job) =>
  renderReview(
    stamp,
    items.map((e) => ({ ...stamp, ...e })),
    job,
  );
const coverage = {
  event: "coverage",
  lines: 91.69,
  files: 19,
  passed: 10,
  skips: 2,
  outside: 4,
  missing: 1,
};
const selection = {
  event: "selection",
  profile: "application",
  reason: "application-change",
};
const application = [
  selection,
  coverage,
  ...[...sourceValidationStages, ...applicationBuildStages].map(([label]) =>
    stage(label),
  ),
];
test("summary scopes metrics to the exact application run", () => {
  const summary = render(application);
  assert.match(summary, /baseline passed/);
  assert.match(summary, /91.69% lines across 19/);
  assert.match(summary, /1.3s/);
  const content = render([
    { ...selection, profile: "content", reason: "supported-chronicle-content" },
    coverage,
    stage("Chronicle validation"),
  ]);
  assert.match(content, /baseline passed/);
  assert.doesNotMatch(content, /91.69/);
  for (const wrong of [
    { revision: "b".repeat(40) },
    { run: "old" },
    { clean: false },
  ])
    assert.doesNotMatch(
      render(application.map((e) => ({ ...e, ...wrong }))),
      /baseline passed|91.69/,
    );
  assert.match(render([]), /provisional.*incomplete/);
  assert.match(render([selection]), /unavailable/);
  assert.match(render(application, "cancelled"), /cancelled/);
  assert.match(
    render([...application, { ...application.at(-1), outcome: "failure" }]),
    /baseline failed/,
  );
});
test("supplemental status output excludes private strings and stale evidence", () => {
  const secret = "postgres://PRIVATE:SECRET@host";
  const report = {
    stale: false,
    revision: stamp.revision,
    results: [
      { id: "test:components", status: "failed", reason: secret },
      { id: "test:e2e", status: "owner-only" },
      { id: "test:motion", status: "skipped" },
      { id: secret, status: secret },
    ],
  };
  const output = render([
    { ...selection, reason: secret },
    { event: "extras", report },
  ]);
  assert.doesNotMatch(output, /PRIVATE|SECRET/);
  assert.match(output, /test:components failed/);
  assert.match(output, /test:e2e owner-only/);
  assert.match(output, /test:motion skipped/);
  assert.doesNotMatch(
    render([{ event: "extras", report: { ...report, stale: true } }]),
    /test:components failed/,
  );
});
