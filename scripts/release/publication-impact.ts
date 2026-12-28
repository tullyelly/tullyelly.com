import { execFileSync } from "node:child_process";
import { catalogPath } from "../optimus-catalog.mjs";
import { remoteImages } from "../../lib/images/optimus-remote.mjs";
import { references } from "./content-profile";

export function publicationGit(...args: string[]) {
  return execFileSync("git", args, {
    encoding: "utf8",
    maxBuffer: 32 * 1024 * 1024,
    stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, GIT_NO_REPLACE_OBJECTS: "1" },
  });
}

export async function productionBaseline(fetcher = fetch) {
  const response = await fetcher("https://www.tullyelly.com/api/__version", {
    redirect: "manual",
    signal: AbortSignal.timeout(10000),
    cache: "no-store",
  });
  if (response.status !== 200 || response.redirected)
    throw new Error("Unverified production identity");
  const { commitSha } = (await response.json()) as { commitSha?: unknown };
  if (typeof commitSha !== "string" || !/^[a-f0-9]{40}$/.test(commitSha))
    throw new Error("Unverified production revision");
  return commitSha;
}

export function assertBaseline(baseline: string, target: string) {
  if (![baseline, target].every((sha) => /^[a-f0-9]{40}$/.test(sha)))
    throw new Error("Unverified production baseline");
  publicationGit("merge-base", "--is-ancestor", baseline, target);
}

// Use both full trees. A deleted mirror has no target-side addition to inspect.
export function publicationImpact(previousSha: string, commit: string) {
  if (![previousSha, commit].every((sha) => /^[a-f0-9]{40}$/.test(sha)))
    throw new Error("code.application-sha");
  const changes = publicationGit(
    "diff",
    "--no-renames",
    "--name-status",
    "-z",
    previousSha,
    commit,
  ).split("\0");
  const paths = new Set<string>();
  const changed = new Set<string>();
  const local = new Set<string>();
  for (let i = 0; i < changes.length - 1; i += 2) {
    const status = changes[i],
      path = changes[i + 1];
    if (!["A", "M", "D"].includes(status))
      throw new Error("code.publication-plan");
    paths.add(path);
    if (status !== "D") changed.add(path);
    if (path.startsWith("public/images/optimus/")) local.add(path.slice(6));
  }
  const mappings = (sha: string) =>
    remoteImages(
      publicationGit("ls-tree", "--name-only", sha, "--", catalogPath).trim()
        ? JSON.parse(publicationGit("show", sha + ":" + catalogPath))
        : [],
    );
  const current = mappings(commit),
    previous = mappings(previousSha);
  const affected = new Set<string>();
  for (const src of new Set([...previous.keys(), ...current.keys()])) {
    if (
      JSON.stringify(previous.get(src)) !== JSON.stringify(current.get(src)) ||
      local.has(src)
    )
      affected.add(src);
  }
  const consumers = new Set<string>();
  const candidates = [...new Set([...affected, ...local])];
  if (candidates.length) {
    for (const path of publicationGit(
      "ls-tree",
      "-rz",
      "--name-only",
      commit,
      "--",
      "content/chronicles",
    ).split("\0")) {
      const slug = path.match(/^content\/chronicles\/([a-z0-9-]+)\.mdx$/)?.[1];
      if (!slug) continue;
      const used = references(
        publicationGit("show", commit + ":" + path),
        slug,
        candidates,
        true,
      );
      if (candidates.some((src) => used.has(src))) {
        consumers.add(path);
        changed.add(path);
      }
    }
  }
  return { paths, changed, consumers, current, affected };
}
