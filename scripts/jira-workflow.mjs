import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { inspectReview, reviewSection, reviewStep } from "./jira-review.mjs";
import { statusStep } from "./jira-status.mjs";
import { pathToFileURL } from "node:url";

import {
  claim,
  current,
  reviewBranch,
  locked,
  beforeCommit,
  selection,
} from "./jira-ownership.mjs";
const keyPattern = /^WU-\d+$/;
const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
export function chicagoDay(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Chicago",
  }).format(now);
}
export function validate({ context, branch, message, paths, day }) {
  selection(context.items);
  if (context.branch !== branch) throw Error("Checkout mismatch");
  const verified = new Date(context.verifiedAt);
  if (!Number.isFinite(verified.getTime()) || chicagoDay(verified) !== day)
    throw Error("Refresh stale review context");
  const keys = [...message.matchAll(/\[(WU-\d+)\]/g)].map((m) => m[1]);
  if (!keys.length || !message.startsWith(`[${keys[0]}]`))
    throw new Error("Start the commit message with the selected [WU-key].");
  const selected = new Set(keys);
  if (
    selected.size !== context.items.length ||
    context.items.some((i) => !selected.has(i.key))
  )
    throw new Error(
      "Message keys must match your selected Jira items exactly.",
    );
  for (const item of context.items) {
    if (!keyPattern.test(item.key) || !["work", "content"].includes(item.kind))
      throw new Error("Invalid selected work item.");
    if (
      item.kind === "content" &&
      paths.some(
        (p) =>
          !/^(content\/chronicles\/.*\.mdx$|app\/.*\/page\.mdx$|public\/images\/|lib\/images\/optimus-images-manifest\.json$)/.test(
            p,
          ),
      )
    )
      throw new Error(
        "Content selection contains non-content paths; split the staged changes.",
      );
    if (
      selected.size > 1 &&
      !message
        .split("\n")
        .some(
          (line) =>
            line.startsWith(`${item.key}: `) &&
            line.length > item.key.length + 2,
        )
    )
      throw new Error(`Combined commit requires a ${item.key}: scope line.`);
  }
  return keys;
}
function snapshot() {
  return {
    context: current(),
    branch: reviewBranch(),
    paths: git("diff", "--cached", "--no-renames", "--name-only", "-z")
      .split("\0")
      .filter(Boolean),
    day: chicagoDay(),
  };
}
export function run(args) {
  const [command, ...rest] = args;
  if (command === "review-section" || command === "review-step") {
    const input = JSON.parse(readFileSync(rest[0], "utf8"));
    if (
      command === "review-step" &&
      (input.authorized !== true ||
        !["execute", "resume", "deliver"].includes(input.mode))
    ) {
      console.log("null");
      return;
    }
    const claim = current();
    const diff = inspectReview(input.plan);
    if (command === "review-section")
      console.log(reviewSection(input.plan, claim, diff));
    else {
      const slug = process.env.RELEASE_APP_SLUG;
      if (!slug) throw Error("Configured review App slug required");
      console.log(
        JSON.stringify(reviewStep(input, claim, diff, slug + "[bot]")),
      );
    }
    return;
  }
  if (command === "status-step") {
    const input = JSON.parse(readFileSync(rest[0], "utf8"));
    const active =
      input.authorized && ["execute", "resume"].includes(input.mode);
    console.log(JSON.stringify(statusStep(input, active ? current() : null)));
    return;
  }
  if (["start", "resume", "adopt", "finish"].includes(command)) {
    console.log(
      JSON.stringify(claim(command, JSON.parse(readFileSync(rest[0], "utf8")))),
    );
    return;
  }
  if (command === "prepare") {
    const file = rest[0];
    const message = readFileSync(file, "utf8");
    const state = snapshot();
    if (!/^\[WU-\d+\]/.test(message) && state.context.items?.length === 1) {
      // Only the user's session-selected, verified key can be inserted.
      const next = `[${state.context.items[0].key}] ${message}`;
      validate({ ...state, message: next });
      execFileSync("node", [
        "-e",
        'require("fs").writeFileSync(process.argv[1],process.argv[2])',
        file,
        next,
      ]);
    }
    return;
  }
  if (command === "check") {
    validate({ ...snapshot(), message: readFileSync(rest[0], "utf8") });
    return;
  }
  if (command !== "commit")
    throw new Error(
      "Use prepare MESSAGE_FILE, check MESSAGE_FILE, or commit HEAD TREE MESSAGE.",
    );
  const [head, tree, message] = rest;
  locked(() => {
    beforeCommit();
    validate({ ...snapshot(), message });
    if (git("rev-parse", "HEAD") !== head || git("write-tree") !== tree)
      throw new Error(
        "HEAD or index advanced; review and recapture the staged diff.",
      );
    const result = spawnSync("git", ["commit", "-m", message], {
      stdio: "inherit",
    });
    if (result.error) throw result.error;
    if (result.status !== 0)
      throw new Error(
        "Git commit failed; inspect hooks and index before retrying.",
      );
  });
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    run(process.argv.slice(2));
  } catch (error) {
    console.error(`Jira workflow: ${error.message}`);
    process.exitCode = 1;
  }
}
