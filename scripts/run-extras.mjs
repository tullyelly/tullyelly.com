import { createHash } from "node:crypto";
import { lstatSync, readFileSync, readlinkSync } from "node:fs";
import { resolve } from "node:path";
import { runCommand } from "./run-stages.mjs";

function fingerprint(plan) {
  const hash = createHash("sha256").update(JSON.stringify(plan));
  for (const path of plan.paths) {
    const stat = lstatSync(path, { throwIfNoEntry: false });
    if (stat?.isFile())
      hash.update(createHash("sha256").update(readFileSync(path)).digest());
    else hash.update(stat?.isSymbolicLink() ? readlinkSync(path) : "absent");
  }
  return hash.digest("hex");
}
export async function runExtras(signal, run = runCommand, preview) {
  const plan = preview();
  const inputs = fingerprint(plan);
  const env = {
    SKIP_DB: "true",
    NEXT_TELEMETRY_DISABLED: "1",
    npm_config_offline: "true",
    npm_config_ignore_scripts: "true",
    ENGINE: "chromium",
  };
  for (const k of [
    "PATH",
    "HOME",
    "SystemRoot",
    "TMPDIR",
    "PLAYWRIGHT_BROWSERS_PATH",
  ])
    if (process.env[k]) env[k] = process.env[k];
  if (plan.base) env.FORMAT_CHECK_BASE = plan.base;
  const results = [];
  let interrupted = false;
  for (const check of plan.checks) {
    const { id, command } = check;
    const started = Date.now();
    let status,
      reason = check.reasons.join(", ");
    if (check.safety !== "offline") status = "owner-only";
    else if (interrupted || signal.aborted) status = "skipped";
    else if (check.requires.length) {
      status = "missing";
      reason = check.requires.join(", ");
    } else if (
      check.dependsOn.some(
        (dep) => !results.some((r) => r.id === dep && r.status === "passed"),
      )
    ) {
      status = "skipped";
      reason = "prerequisite failed";
    } else {
      const [tool, ...args] = command;
      const binary =
        tool === "playwright"
          ? resolve("node_modules/.bin/playwright")
          : tool === "node"
            ? process.execPath
            : tool;
      try {
        const result = await run(id, binary, args, started, env, {
          quiet: true,
          signal,
        });
        interrupted = Boolean(result.signal || signal.aborted);
        status = interrupted
          ? "interrupted"
          : result.code === "ENOENT"
            ? "missing"
            : result.status === 0
              ? "passed"
              : "failed";
      } catch {
        status = signal.aborted ? "interrupted" : "failed";
      }
    }
    results.push({ id, status, reason, durationMs: Date.now() - started });
  }
  const stale = inputs !== fingerprint(preview());
  if (stale)
    for (const r of results)
      if (r.status === "passed") {
        r.status = "skipped";
        r.reason = "inputs changed";
      }
  const outcome =
    interrupted || signal.aborted
      ? "interrupted"
      : results.some((r) => r.status === "failed")
        ? "failed"
        : stale ||
            plan.scope === "unknown" ||
            results.some((r) => r.status !== "passed")
          ? "incomplete"
          : "passed";
  return {
    revision: plan.revision,
    profile: plan.profile,
    scope: plan.scope,
    inputs,
    stale,
    outcome,
    results,
  };
}
