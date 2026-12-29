#!/usr/bin/env node
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

import { statSync } from "node:fs";
import { matchesGlob, relative } from "node:path";
import { pathToFileURL } from "node:url";
import { record } from "./review-evidence.mjs";
import { discover } from "./change-set.cjs";

const local = (file) =>
  relative(process.cwd(), resolve(file)).replaceAll("\\", "/");
export function scopeReport(
  summary,
  lcov,
  change,
  patterns,
  ignored = [],
  exists = existsSync,
) {
  const measured = new Map(
    Object.entries(summary)
      .filter(([file]) => file !== "total")
      .map(([file, data]) => [local(file), data]),
  );
  const areas = {},
    uncovered = [],
    outside = [],
    missing = [],
    deleted = [],
    excluded = [];
  const records = new Map();
  for (const block of lcov.split("end_of_record")) {
    const file = block.match(/^SF:(.+)$/m)?.[1];
    if (file)
      records.set(
        local(file),
        Array.from(block.matchAll(/^DA:(\d+),0(?:,|$)/gm), (m) => Number(m[1])),
      );
  }
  for (const [path, data] of measured) {
    const area = path.split("/").slice(0, -1).join("/") || "root";
    areas[area] = (areas[area] ?? 0) + 1;
    const lines = records.get(path);
    if (!lines || data.lines.total - data.lines.covered !== lines.length)
      throw Error("inconsistent coverage artifacts");
    if (lines.length)
      uncovered.push({ path, lines: lines.slice(0, 12), count: lines.length });
  }
  for (const path of change.paths) {
    if (!exists(path)) {
      deleted.push(path);
      continue;
    }
    if (measured.has(path)) continue;
    let included = false;
    for (const pattern of patterns)
      if (matchesGlob(path, pattern.replace(/^!/, "")))
        included = !pattern.startsWith("!");
    if (
      included &&
      !ignored.some((pattern) =>
        new RegExp(pattern.replace("<rootDir>", process.cwd())).test(
          resolve(path),
        ),
      )
    )
      missing.push(path);
    else {
      outside.push(path);
      if (/\.(ts|tsx)$/.test(path)) excluded.push(path);
    }
  }
  const metrics = Object.fromEntries(
    ["lines", "statements", "functions", "branches"].map((key) => [
      key,
      summary.total[key].total ? summary.total[key].pct : null,
    ]),
  );
  return {
    files: measured.size,
    areas,
    metrics,
    uncovered,
    comparison: change.scope,
    outside,
    excluded,
    missing,
    deleted,
  };
}

export function readRun(start, dir = "coverage") {
  const files = ["coverage-summary.json", "lcov.info"].map((name) =>
    resolve(dir, name),
  );
  if (
    !Number.isFinite(start) ||
    files.some((file) => statSync(file).mtimeMs < start - 1)
  )
    throw Error("stale coverage");
  return [
    JSON.parse(readFileSync(files[0], "utf8")),
    readFileSync(files[1], "utf8"),
  ];
}
export default async function reportJest(results) {
  if (!results.coverageMap) return results;
  try {
    const [summary, lcov] = readRun(results.startTime);
    const { coverageSelection } = await import("../jest.config.cjs").then(
      (m) => m.default,
    );
    const report = scopeReport(
      summary,
      lcov,
      discover(),
      coverageSelection.collectCoverageFrom,
      coverageSelection.coveragePathIgnorePatterns,
    );
    if (report.files !== results.coverageMap.files().length) throw Error();
    record("coverage", {
      files: report.files,
      lines: report.metrics.lines,
      skips: results.numPendingTests,
      passed: results.numPassedTests,
      outside: report.outside.length,
      missing: report.missing.length,
    });
    console.log(
      "Jest selected coverage",
      JSON.stringify(
        {
          ...report,
          skipped: results.numPendingTests,
          todo: results.numTodoTests,
        },
        (key, value) =>
          Array.isArray(value) && value.length > 20
            ? { count: value.length, sample: value.slice(0, 20) }
            : value,
      ),
    );
  } catch {
    console.warn(
      "Jest scope unavailable (missing, stale or inconsistent artifacts).",
    );
  }
  return results;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  const summaryPath = resolve(
    process.cwd(),
    process.argv[2] ?? "coverage/coverage-summary.json",
  );

  if (!existsSync(summaryPath)) {
    throw new Error(`Coverage summary not found at ${summaryPath}`);
  }

  const summary = JSON.parse(readFileSync(summaryPath, "utf8"));
  const totals = summary.total ?? {};
  const metrics = {
    lines: totals.lines?.pct ?? 0,
    statements: totals.statements?.pct ?? 0,
    functions: totals.functions?.pct ?? 0,
    branches: totals.branches?.pct ?? 0,
  };

  const report = `Coverage summary: lines ${metrics.lines.toFixed(2)}%, statements ${metrics.statements.toFixed(2)}%, functions ${metrics.functions.toFixed(2)}%, branches ${metrics.branches.toFixed(2)}%`;
  console.log(report);

  if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(
      process.env.GITHUB_STEP_SUMMARY,
      `### Coverage\n\n- Lines: ${metrics.lines.toFixed(2)}%\n- Statements: ${metrics.statements.toFixed(2)}%\n- Functions: ${metrics.functions.toFixed(2)}%\n- Branches: ${metrics.branches.toFixed(2)}%\n`,
    );
  }

  const minimum = Number(process.env.COVERAGE_MINIMUM ?? 80);
  if (Number.isNaN(minimum)) {
    throw new Error(
      `Invalid COVERAGE_MINIMUM value: ${process.env.COVERAGE_MINIMUM}`,
    );
  }

  if (metrics.lines < minimum) {
    throw new Error(
      `Line coverage ${metrics.lines.toFixed(2)}% is below the ${minimum}% threshold.`,
    );
  }
}
