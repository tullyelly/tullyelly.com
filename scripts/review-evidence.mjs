import { execFileSync } from "node:child_process";
import { appendFileSync, mkdirSync, readFileSync } from "node:fs";

// Keep optional review evidence separate from protected release reports.
export function identity(afterBuild = false) {
  const git = (...args) =>
    execFileSync("git", args, {
      stdio: ["ignore", "pipe", "ignore"],
      encoding: "utf8",
    }).trim();
  const revision = git("rev-parse", "HEAD");
  return {
    revision,
    run: process.env.REVIEW_RUN,
    clean: !git(
      "status",
      "--porcelain",
      "--untracked-files=normal",
      ...(afterBuild ? ["--", ".", ":(exclude)next-env.d.ts"] : []),
    ),
  };
}
export function record(event, details, stamp) {
  if (!process.env.REVIEW_RUN) return;
  try {
    mkdirSync(".cache", { recursive: true });
    appendFileSync(
      ".cache/review.jsonl",
      JSON.stringify({ ...details, event, ...(stamp ?? identity()) }) + "\n",
    );
  } catch {
    console.warn("Optional review evidence unavailable");
  }
}
export function readEvidence() {
  try {
    return readFileSync(".cache/review.jsonl", "utf8")
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line));
  } catch {
    return [];
  }
}
