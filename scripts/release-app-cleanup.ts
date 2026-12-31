/** Explicit, leased branch deletion through the existing App; no personal SSH. */
import { openSync, closeSync, unlinkSync } from "node:fs";
import { cleanupAllowed } from "./release/cleanup";
import { execFileSync } from "node:child_process";
import { config } from "dotenv";
import { z } from "zod";
import {
  appConfiguration,
  githubApi,
  RELEASE_REPOSITORY,
  withScopedInstallationToken,
} from "./release/app";
import {
  installationGitEnvironment,
  readSecureAppKey,
  verifyInstallationPushUrl,
} from "./release/publish";

const sha = z.string().regex(/^[a-f0-9]{40}$/);
const branch = z.object({
  name: z.string(),
  protected: z.boolean(),
  commit: z.object({ sha }),
});
const repository = `/repos/${RELEASE_REPOSITORY}`;
const url = `https://github.com/${RELEASE_REPOSITORY}.git`;
async function main() {
  const [mode, name, expected, ...extra] = process.argv.slice(2);
  if (
    !["plan", "delete"].includes(mode) ||
    extra.length ||
    (mode === "delete" && (!name || !expected))
  )
    throw new Error("Usage: <plan|delete> [branch expected-SHA]");
  if (name)
    execFileSync("git", ["check-ref-format", `refs/heads/${name}`], {
      stdio: "pipe",
    });
  if (expected) sha.parse(expected);
  config({ path: ".env.release-dispatch.local", quiet: true });
  const configuration = appConfiguration({
    ...process.env,
    GITHUB_REPOSITORY: RELEASE_REPOSITORY,
  });
  const key = readSecureAppKey(
    z.string().min(1).parse(process.env.RELEASE_APP_PRIVATE_KEY_PATH),
  );
  await withScopedInstallationToken(
    configuration,
    key,
    { contents: mode === "delete" ? "write" : "read", pull_requests: "read" },
    async (token) => {
      const env: NodeJS.ProcessEnv = {
        ...installationGitEnvironment(token, process.env),
        NODE_ENV: process.env.NODE_ENV,
      };
      verifyInstallationPushUrl(url, env);
      const git = (args: string[]) =>
        execFileSync("git", args, {
          env,
          encoding: "utf8",
          stdio: "pipe",
        }).trim();
      async function pages(path: string): Promise<unknown[]> {
        const result: unknown[] = [];
        for (let page = 1; ; page++) {
          const items = z
            .array(z.unknown())
            .parse(
              await githubApi(
                `${repository}/${path}${path.includes("?") ? "&" : "?"}per_page=100&page=${page}`,
                token,
              ),
            );
          result.push(...items);
          if (items.length < 100) return result;
        }
      }
      async function inspect() {
        const metadata = z
          .object({ default_branch: z.string() })
          .parse(await githubApi(repository, token));
        const branches = z.array(branch).parse(await pages("branches"));
        const pulls = z
          .array(z.object({ head: z.object({ ref: z.string() }) }))
          .parse(await pages("pulls?state=open"));
        const main = branches.find((b) => b.name === metadata.default_branch);
        if (!main) throw new Error("Default branch unavailable");
        const active = new Set(
          git(["worktree", "list", "--porcelain"])
            .split("\n")
            .filter((l) => l.startsWith("branch refs/heads/"))
            .map((l) => l.slice("branch refs/heads/".length)),
        );
        const result = [];
        for (const b of branches) {
          if (name && b.name !== name) continue;
          let reason =
            b.name === metadata.default_branch || b.name === "main"
              ? "default branch"
              : b.protected
                ? "protected branch"
                : active.has(b.name)
                  ? "active worktree"
                  : pulls.some((p) => p.head.ref === b.name)
                    ? "open PR"
                    : "";
          let comparisonStatus = "unknown";
          if (!reason) {
            const comparison = z
              .object({ status: z.string() })
              .parse(
                await githubApi(
                  `${repository}/compare/${main.commit.sha}...${b.commit.sha}`,
                  token,
                ),
              );
            comparisonStatus = comparison.status;
            if (!["behind", "identical"].includes(comparison.status))
              reason = "not merged into live default";
          }
          if (!reason && expected && expected !== b.commit.sha)
            reason = "tip changed";
          result.push({
            branch: b.name,
            sha: b.commit.sha,
            eligible: cleanupAllowed({
              branch: b.name,
              defaultBranch: metadata.default_branch,
              protected: b.protected,
              active: active.has(b.name),
              openPr: pulls.some((p) => p.head.ref === b.name),
              comparison: comparisonStatus,
              actualSha: b.commit.sha,
              expectedSha: expected ?? b.commit.sha,
            }),
            reason,
          });
        }
        return result;
      }
      const candidates = await inspect();
      if (mode === "plan") {
        console.log(JSON.stringify(candidates, null, 2));
        return;
      }
      // Fresh evidence immediately before a leased Git push; server branch rules remain authoritative.
      const lockPath =
        git(["rev-parse", "--path-format=absolute", "--git-common-dir"]) +
        "/jira-mutation.lock";
      const lock = openSync(lockPath, "wx", 0o600);
      try {
        const fresh = (await inspect()).find((b) => b.branch === name);
        if (!fresh?.eligible || fresh.sha !== expected)
          throw new Error("Branch missing, changed or unsafe");
        git([
          "push",
          `--force-with-lease=refs/heads/${name}:${expected}`,
          url,
          `:refs/heads/${name}`,
        ]);
        if (git(["ls-remote", url, `refs/heads/${name}`]))
          throw new Error("Deletion not verified; inspect before retry");
        console.log(
          JSON.stringify({
            deleted: name,
            expectedSha: expected,
            verified: true,
          }),
        );
      } finally {
        closeSync(lock);
        unlinkSync(lockPath);
      }
    },
  );
}
main().catch(() => {
  console.error(
    "App cleanup stopped; inspect branch safety, permissions, hooks and token cleanup. Credential and API bodies omitted.",
  );
  process.exitCode = 1;
});
