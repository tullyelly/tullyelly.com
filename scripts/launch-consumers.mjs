// Offline only. Feed fresh connector reports via stdin to compare both branches.
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { posix as path } from "node:path";
import ts from "typescript";
import { isDeepStrictEqual } from "node:util";
const prefix = "db/diagnostics/experiences/launch-dependencies";
const baseline = JSON.parse(readFileSync(prefix + ".json", "utf8"));
const sql = readFileSync(prefix + ".sql", "utf8");
const sources = sql
  .match(/c\.relname IN \(([^)]+)\)/)[1]
  .split(",")
  .map((s) => s.slice(1, -1));
const views = [
  ...new Set([
    "v_experience_visits",
    "v_experience_ratings",
    ...baseline.filter((x) => x[1] === "view").map((x) => x[2].split(".")[1]),
    ...Array.from(
      readFileSync(
        "db/migrations/149_experience_trade_readers.sql",
        "utf8",
      ).matchAll(/^CREATE VIEW dojo\.(v_experience_\w+) WITH/gm),
      (match) => match[1],
    ),
  ]),
];
const writers = process.argv[2] === "--writers";
if (process.argv.length === 3 && (writers || process.argv[2] === "--compare")) {
  const expected = writers
    ? JSON.parse(
        readFileSync("db/diagnostics/experiences/launch-writers.json", "utf8"),
      )
    : baseline;
  const reports = JSON.parse(readFileSync(0, "utf8"));
  if (!Array.isArray(reports) || reports.length !== 2)
    throw Error("Expected two independent branch reports");
  for (const branch of [
    "br-crimson-fog-ae22ws22",
    "br-withered-snow-aea0yck6",
  ]) {
    const report = reports.find((x) => x.branch === branch);
    const observed = writers ? { ...report } : report?.dependencies;
    if (writers) delete observed.branch;
    if (
      (!writers && Number(report?.source_count) !== sources.length) ||
      !isDeepStrictEqual(observed, expected)
    )
      throw Error("Review dependency changes on " + branch);
  }
  console.log("Both branch inventories match.");
} else if (process.argv.length === 2) {
  const files = execFileSync("git", ["ls-files", "-z"], {
    encoding: "utf8",
    maxBuffer: 16777216,
  })
    .split("\0")
    .filter(
      (file) =>
        /\.(?:[cm]?[jt]sx?|py|sql|sh|yml|yaml|prisma)$/.test(file) &&
        !/(?:^|\/)(?:__tests__|tests|fixtures|node_modules|coverage|\.next)\/|\.(?:spec|test)\.|^db\/(?:migrations|diagnostics|operations)\//.test(
          file,
        ),
    );
  const index = new Set(files);
  const references = new Map();
  const imports = new Map();
  for (const file of files) {
    const body = readFileSync(file, "utf8");
    const tokens = new Set(body.toLowerCase().match(/[a-z_][a-z0-9_]*/g));
    const direct = [
      ...sources,
      ...views,
      "xp_subject",
      "xp_citation",
      "xp_document",
      "xp_passage",
      "xp_historical_score",
    ].filter((name) => tokens.has(name));
    if (direct.length) references.set(file, direct);
    if (!/\.[cm]?[jt]sx?$/.test(file)) continue;
    for (const item of ts.preProcessFile(body, true, true).importedFiles) {
      const name = item.fileName;
      const base = name.startsWith("@/")
        ? name.slice(2)
        : name.startsWith(".")
          ? path.join(path.dirname(file), name)
          : undefined;
      if (!base) continue;
      const target = [
        "",
        ".ts",
        ".tsx",
        ".js",
        ".jsx",
        ".mjs",
        "/index.ts",
        "/index.tsx",
      ]
        .map((s) => base + s)
        .find((f) => index.has(f));
      if (!target) continue;
      if (!imports.has(target)) imports.set(target, new Set());
      imports.get(target).add(file);
    }
  }
  const result = [];
  for (const [file, objects] of references) {
    const seen = new Set([file]);
    for (const next of seen)
      for (const consumer of imports.get(next) ?? []) seen.add(consumer);
    const routes = [...seen]
      .filter((x) => /^app\/.*\/(?:page|route|layout)\.[jt]sx?$/.test(x))
      .sort();
    result.push({ file, objects, downstream: seen.size - 1, routes });
  }
  console.log(JSON.stringify(result, null, 2));
} else
  throw Error(
    "Use no options for checkout inventory or --compare or --writers for branch reports",
  );
