const { gitPaths, localPaths } = require("./change-set.cjs");
const { existsSync } = require("node:fs");
const { resolve } = require("node:path");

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
  const local = committedOnly ? [] : localPaths(root, ["--diff-filter=AMR"]);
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
