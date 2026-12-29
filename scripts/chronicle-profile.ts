/** Select from a verified production revision; unavailable identity uses full validation. */
import { record } from "./review-evidence.mjs";
import { execFileSync, spawnSync } from "node:child_process";
import {
  appendFileSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import {
  classifyContent,
  type ContentProfile,
} from "./release/content-profile";
import { ciProductionRevision } from "./ci-production-revision";
import { productionRevision } from "./production-revision";
import { validateChangedContent } from "./release/validate-content";

const git = (...args: string[]) =>
  execFileSync("git", args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
export async function selectContentProfile(fetcher: typeof fetch = fetch) {
  const target = git("rev-parse", "HEAD");
  const revision = await productionRevision(fetcher);
  if (revision.issue) console.warn("Production revision:", revision.issue);
  let baseline = revision.sha;
  if (revision.issue === "http-403" && process.env.GITHUB_ACTIONS === "true") {
    const parents = git("show", "-s", "--format=%P", target).split(" ");
    const head =
      process.env.GITHUB_EVENT_NAME === "pull_request"
        ? parents.length === 2
          ? parents[1]
          : ""
        : target;
    baseline = await ciProductionRevision(target, head, process.env, fetcher);
    console.warn(
      "CI production identity:",
      baseline ? "verified" : "unavailable",
    );
  }
  const profile = classifyContent(
    baseline ?? "unavailable",
    target,
    process.cwd(),
    (issue) => console.warn("Production revision:", issue),
  );
  if (git("status", "--porcelain", "--untracked-files=no")) {
    profile.profile = "application";
    profile.reason = "uncommitted-tracked-changes";
  }
  return profile;
}
const contentTests = [
  "__tests__/alter-ego.test.ts",
  "__tests__/chronicle-person-tags.test.ts",
  "__tests__/ChronicleMdxRenderer.test.tsx",
  "__tests__/ChronicleSectionMdxRenderer.test.tsx",
  "__tests__/resolve-chronicle-image-path.test.ts",
  "__tests__/alias-chronicles.test.ts",
  "__tests__/review-chronicle-feed.test.tsx",
  "__tests__/related-content.test.ts",
];
function run(args: string[]) {
  const child = spawnSync("npm", args, {
    stdio: "inherit",
    env: { ...process.env, SKIP_DB: "true" },
  });
  if (child.error || child.signal || child.status !== 0)
    throw new Error("Chronicle validation command failed");
}
export async function validateProfile(profile: ContentProfile) {
  const fresh = classifyContent(profile.baseline, git("rev-parse", "HEAD"));
  if (
    JSON.stringify(fresh) !== JSON.stringify(profile) ||
    fresh.profile !== "content"
  )
    throw new Error("Content profile changed; select again");
  run(["run", "prepare:content"]);
  // Regeneration must reproduce the tracked manifest; cache data is not evidence.
  git("diff", "--exit-code", "--", "lib/images/optimus-images-manifest.json");
  console.log(JSON.stringify(await validateChangedContent(fresh)));
  run([
    "run",
    "test:prepared",
    "--",
    "--runInBand",
    "--runTestsByPath",
    ...contentTests,
  ]);
}
async function timedValidation(profile: ContentProfile) {
  const start = Date.now();
  let outcome = "failure";
  try {
    await validateProfile(profile);
    outcome = "success";
  } finally {
    record("stage", {
      label: "Chronicle validation",
      durationMs: Date.now() - start,
      outcome,
    });
  }
}
async function main() {
  const mode = process.argv[2];
  if (
    !["select", "validate", "hook"].includes(mode) ||
    process.argv.length !== 3
  )
    throw new Error("Usage: chronicle-profile.ts <select|validate|hook>");
  if (mode === "validate") {
    await timedValidation(
      JSON.parse(readFileSync(".cache/content-profile.json", "utf8")),
    );
    return;
  }
  const profile = await selectContentProfile();
  mkdirSync(".cache", { recursive: true });
  writeFileSync(
    ".cache/content-profile.json",
    JSON.stringify(profile, null, 2) + "\n",
  );
  record("selection", {
    profile: profile.profile,
    reason: profile.reason.split(":")[0],
  });
  console.log(JSON.stringify(profile));
  if (process.env.GITHUB_OUTPUT)
    appendFileSync(process.env.GITHUB_OUTPUT, `profile=${profile.profile}\n`);
  if (mode === "hook") {
    if (profile.profile !== "content") {
      process.exitCode = 2;
      return;
    }
    await timedValidation(profile);
  }
}
if (/chronicle-profile\.(?:ts|cjs)$/.test(process.argv[1] ?? ""))
  main().catch(() => {
    console.error(
      "Chronicle checks failed; inspect publication source and assets.",
    );
    process.exitCode = 1;
  });
