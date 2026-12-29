const { execFileSync } = require("node:child_process");
const { existsSync } = require("node:fs");
const { resolve } = require("node:path");

function gitPaths(root, args) {
  try {
    return execFileSync("git", args, {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    })
      .split("\0")
      .filter(Boolean);
  } catch {
    return [];
  }
}
/** @param {Record<string, string | undefined>} [env] */
function selectSmokeFiles(base, root = process.cwd(), env = process.env) {
  const committed = gitPaths(root, [
    "diff",
    "--name-only",
    "-z",
    "--diff-filter=AMR",
    `${base}...HEAD`,
  ]);
  const committedOnly =
    env.CI === "true" ||
    env.GIT_PUSH_OPTION_COUNT !== undefined ||
    env.JIRA_SMOKE_COMMITTED_ONLY === "1";
  const local = committedOnly
    ? []
    : [
        ...gitPaths(root, ["diff", "--name-only", "-z", "--diff-filter=AMR"]),
        ...gitPaths(root, [
          "diff",
          "--cached",
          "--name-only",
          "-z",
          "--diff-filter=AMR",
        ]),
        ...gitPaths(root, ["ls-files", "--others", "--exclude-standard", "-z"]),
      ];
  return filterSource(
    [...new Set([...committed, ...local])].filter((file) =>
      existsSync(resolve(root, file)),
    ),
  );
}

function filterSource(files) {
  const re = /\.(ts|tsx|js|jsx|mjs|cjs)$/i;
  return files.filter((file) => re.test(file));
}

module.exports = { selectSmokeFiles };
