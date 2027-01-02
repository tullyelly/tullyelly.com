import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
const run = (args, input) =>
  execFileSync(process.execPath, ["scripts/launch-consumers.mjs", ...args], {
    input,
    encoding: "utf8",
    stdio: "pipe",
  });
const dependencies = JSON.parse(
  readFileSync("db/diagnostics/experiences/launch-dependencies.json", "utf8"),
);
test("compare independent reports and reject missing, duplicate or changed results", () => {
  const branches = ["br-crimson-fog-ae22ws22", "br-withered-snow-aea0yck6"];
  const reports = branches.map((branch) => ({
    branch,
    source_count: "13",
    dependencies,
  }));
  const compare = (rows) => run(["--compare"], JSON.stringify(rows));
  assert.match(compare(reports), /match/);
  for (const other of [
    reports[0],
    { ...reports[1], dependencies: dependencies.slice(1) },
    { ...reports[1], source_count: "12" },
  ])
    assert.throws(() => compare([reports[0], other]));
  assert.throws(() => compare([reports[0]]));
});
test("view-only readers and indirect search consumers are included", () => {
  const rows = JSON.parse(run([]));
  for (const [file, object] of [
    ["lcs-db", "v_experience_visits"],
    ["usps-db", "v_experience_visits"],
    ["review-db", "xp_citation"],
    ["tcdb-trade-db", "v_experience_trade_day"],
    ["shaolin-release-detail", "v_experience_activity"],
  ]) {
    assert.ok(
      rows
        .find((x) => x.file === "lib/" + file + ".ts")
        ?.objects.includes(object),
    );
  }
  const sets = rows.find((x) => x.file === "lib/set-collector-db.ts");
  assert.ok(sets.objects.includes("v_set_collector_header_snapshot"));
  assert.ok(sets.routes.includes("app/cardattack/set-collector/page.tsx"));
  assert.ok(sets.routes.includes("app/search/page.tsx"));
  assert.ok(rows.some((x) => x.file === "scripts/generate-snapshots.mjs"));
  assert.ok(!rows.some((x) => x.file.startsWith("db/migrations/")));
});
test("the writer inventory detects trigger, role and method drift", () => {
  const shape = JSON.parse(
    readFileSync("db/diagnostics/experiences/launch-writers.json", "utf8"),
  );
  const pair = ["br-crimson-fog-ae22ws22", "br-withered-snow-aea0yck6"].map(
    (branch) => ({ ...shape, branch }),
  );
  const compare = () => run(["--writers"], JSON.stringify(pair));
  assert.match(compare(), /match/);
  for (const patch of [
    { triggers: [] },
    { sequences: [] },
    { saves: {} },
    { missing_or_rls: "1" },
  ]) {
    pair[1] = { ...shape, branch: pair[1].branch, ...patch };
    assert.throws(compare);
  }
});
