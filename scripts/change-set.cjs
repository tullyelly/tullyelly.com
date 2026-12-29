const { execFileSync } = require("node:child_process");
const { readFileSync } = require("node:fs");
const git = (root, ...args) =>
  execFileSync("git", args, {
    cwd: root,
    stdio: ["ignore", "pipe", "pipe"],
    encoding: "utf8",
    maxBuffer: 32 * 1024 * 1024,
    env: { ...process.env, GIT_OPTIONAL_LOCKS: "0", GIT_NO_LAZY_FETCH: "1" },
  });
function gitPaths(root, args) {
  return git(root, ...args)
    .split("\0")
    .filter(Boolean);
}
function localPaths(root, options = []) {
  return [
    ...gitPaths(root, ["diff", "--name-only", "-z", ...options]),
    ...gitPaths(root, ["diff", "--cached", "--name-only", "-z", ...options]),
    ...gitPaths(root, ["ls-files", "--others", "--exclude-standard", "-z"]),
  ];
}
function discover(root = process.cwd(), env = process.env) {
  let revision = null;
  try {
    revision = git(root, "rev-parse", "--verify", "HEAD").trim();
    let base;
    if (env.GITHUB_ACTIONS === "true") {
      const event = JSON.parse(readFileSync(env.GITHUB_EVENT_PATH, "utf8"));
      const ref =
        env.GITHUB_EVENT_NAME === "pull_request"
          ? event.pull_request?.base?.sha
          : env.GITHUB_EVENT_NAME === "push"
            ? event.before
            : null;
      if (!/^[0-9a-f]{40}$/.test(ref) || revision !== env.GITHUB_SHA)
        throw Error();
      base = git(root, "rev-parse", "--verify", ref + "^{commit}").trim();
    } else {
      if (env.CI === "true" && !env.FORMAT_CHECK_BASE) throw Error();
      base = git(
        root,
        "merge-base",
        "--",
        env.FORMAT_CHECK_BASE || "origin/main",
        revision,
      ).trim();
    }
    const committed = gitPaths(root, [
      "diff",
      "--no-renames",
      "--name-only",
      "-z",
      base,
      revision,
    ]);
    const paths = [
      ...new Set([...committed, ...localPaths(root, ["--no-renames"])]),
    ].sort();
    return { revision, base, paths, scope: paths.length ? "changed" : "empty" };
  } catch {
    return { revision, base: null, paths: [], scope: "unknown" };
  }
}
module.exports = { discover, gitPaths, localPaths };
