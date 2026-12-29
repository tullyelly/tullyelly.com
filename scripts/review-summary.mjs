import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { identity, readEvidence } from "./review-evidence.mjs";
import {
  sourceValidationStages,
  applicationBuildStages,
} from "./validation-stages.mjs";
import { planChanges } from "./extra-checks.mjs";

const stages = [...sourceValidationStages, ...applicationBuildStages];
const reasons = new Set([
  "application-change",
  "no-publication-change",
  "unsupported-mdx",
  "invalid-image-manifest",
  "unrelated-image-manifest-change",
  "unsupported-asset-consumer",
  "unreferenced-image-change",
  "supported-chronicle-content",
  "unverified-content-or-baseline",
  "unverified-baseline",
  "uncommitted-tracked-changes",
]);
const statuses = new Set([
  "passed",
  "failed",
  "skipped",
  "interrupted",
  "missing",
  "owner-only",
]);
const extras = planChanges(
  { paths: [], scope: "unknown" },
  () => true,
  () => "fixture",
).checks;
const count = (n) => Number.isSafeInteger(n) && n >= 0;
function duration(ms) {
  return count(ms) ? " " + (ms / 1000).toFixed(1) + "s" : "";
}
export function renderReview({ revision, run, clean }, events, job, headers) {
  const sha = /^[0-9a-f]{40}$/.test(revision) ? revision : "unknown";
  const rows = events.filter(
    (e) =>
      e &&
      run &&
      clean &&
      sha !== "unknown" &&
      e.clean === true &&
      e.run === run &&
      e.revision === sha,
  );
  const selected = rows.findLast((e) => e.event === "selection");
  const profile = ["content", "application"].includes(selected?.profile)
    ? selected.profile
    : "provisional";
  const reason = reasons.has(selected?.reason)
    ? selected.reason
    : "selection unavailable";
  const content = profile === "content";
  const first = rows.findLastIndex(
    (e) => e.event === "start" && e.label === stages[0][0],
  );
  const active = rows.slice(Math.max(0, first, rows.lastIndexOf(selected)));
  const labels = content
    ? [["Chronicle validation", null, [null, "Chronicle"]]]
    : stages;
  let incomplete = false,
    failed = false;
  const checks = labels.map(([label, , args]) => {
    const result = active.findLast(
      (e) => e.event === "stage" && e.label === label,
    );
    const status = ["success", "failure"].includes(result?.outcome)
      ? result.outcome
      : "unavailable";
    if (status === "unavailable") incomplete = true;
    if (status === "failure") failed = true;
    return args[1] + " " + status + duration(result?.durationMs);
  });
  const outcome =
    job === "cancelled"
      ? "cancelled"
      : job === "failure" || failed
        ? "failed"
        : incomplete || profile === "provisional"
          ? "incomplete"
          : "passed";
  const lines = [
    "### Validation",
    `\`${sha}\` · ${profile} (${reason}) · baseline ${outcome}`,
    checks.join(" · "),
  ];
  if (!rows.length)
    lines.push(
      "Missing, dirty or stale evidence. Confirm the tested checkout and run.",
    );
  if (job)
    lines.push(
      "CI headers " +
        (["success", "failure", "cancelled", "skipped"].includes(headers)
          ? headers
          : "unavailable"),
    );
  const c = active.findLast((e) => e.event === "coverage");
  const jest = active.findLast(
    (e) =>
      e.event === "stage" &&
      e.label === stages.find((s) => s[2][1] === "test:ci:prepared")[0],
  );
  if (
    profile === "application" &&
    jest?.outcome === "success" &&
    c &&
    active.indexOf(c) < active.indexOf(jest) &&
    [c.files, c.skips, c.passed, c.outside, c.missing].every(count) &&
    c.files > 0 &&
    Number.isFinite(c.lines) &&
    c.lines >= 0 &&
    c.lines <= 100
  ) {
    lines.push(
      `Jest ${c.passed} passed, ${c.skips} skipped. ${c.lines}% lines across ${c.files} selected files. Changed outside scope ${c.outside}, missing ${c.missing}.`,
    );
  } else
    lines.push(
      content
        ? "Application coverage outside this profile."
        : "Matching coverage unavailable.",
    );
  const report = rows.findLast((e) => e.event === "extras")?.report;
  const results =
    report?.revision === sha &&
    report.stale === false &&
    Array.isArray(report.results)
      ? report.results
      : null;
  const selectedExtras = [];
  if (results)
    for (const check of extras) {
      const r = results.find((item) => item?.id === check.id);
      if (r)
        selectedExtras.push(
          check.id +
            " " +
            (statuses.has(r.status) &&
            (check.safety !== "owner" || r.status === "owner-only")
              ? r.status
              : "incomplete") +
            duration(r.durationMs),
        );
    }
  lines.push(
    "Supplemental checks and fixtures · " +
      (selectedExtras.join(" · ") ||
        (results?.length === 0 && report.scope === "empty"
          ? "empty diff"
          : "unavailable")),
  );
  lines.push(
    "Live journeys and physical gestures unverified. Connected E2E and database writes remain owner-only.",
  );
  lines.push(
    "James · " +
      (outcome !== "passed"
        ? "Inspect failures or missing evidence before approval."
        : content
          ? "Review changed articles, images and links."
          : "Review the diff, affected behavior and outstanding gaps."),
  );
  return lines.join("\n\n");
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  const { REVIEW_JOB, REVIEW_HEADERS } = process.env;
  console.log(
    renderReview(identity(true), readEvidence(), REVIEW_JOB, REVIEW_HEADERS),
  );
}
