/** @jest-environment node */
import { readFileSync } from "node:fs";
import { ciProductionRevision } from "../scripts/ci-production-revision";
import {
  observeProduction,
  projectId,
  teamId,
} from "../scripts/release/production-identity.mjs";

const sha = "a".repeat(40),
  head = "b".repeat(40),
  target = "c".repeat(40),
  main = "d".repeat(40);
const env: NodeJS.ProcessEnv = {
  NODE_ENV: "test",
  GITHUB_ACTIONS: "true",
  GITHUB_REPOSITORY: "tullyelly/tullyelly.com",
  GITHUB_RUN_ID: "23",
  GITHUB_RUN_ATTEMPT: "1",
  GITHUB_WORKFLOW: "CI",
  GITHUB_EVENT_NAME: "pull_request",
  GITHUB_SHA: target,
  GITHUB_BASE_REF: "main",
  GITHUB_REF: "refs/pull/797/merge",
};
function fixture() {
  const success = { status: "completed", conclusion: "success" };
  const run = {
    ...success,
    id: 94,
    display_title: `Identity for CI 23 ${head}`,
    created_at: new Date().toISOString(),
    event: "workflow_run",
    head_branch: "main",
    path: ".github/workflows/ci-production-identity.yml",
    head_sha: main,
    run_attempt: 1,
    repository: { full_name: env.GITHUB_REPOSITORY },
  };
  const runs = [run];
  const jobs = ["observe", "Production " + sha].map((name) => ({
    ...success,
    name,
    head_sha: main,
    run_id: 94,
  }));
  const fetcher = jest.fn(
    async (url: Parameters<typeof fetch>[0], _options?: RequestInit) =>
      Response.json(
        String(url).endsWith("/jobs")
          ? { total_count: jobs.length, jobs }
          : { workflow_runs: runs },
      ),
  );
  return { run, runs, jobs, fetcher };
}
test("anonymous lookup binds the trusted observer to CI run and PR head or main push", async () => {
  const f = fixture();
  expect(await ciProductionRevision(target, head, env, f.fetcher)).toBe(sha);
  expect(f.fetcher.mock.calls[1][0]).toBe(
    "https://api.github.com/repos/tullyelly/tullyelly.com/actions/runs/94/attempts/1/jobs",
  );
  for (const [, options] of f.fetcher.mock.calls) {
    expect(options?.headers).toBeUndefined();
    expect(options?.redirect).toBe("error");
  }
  expect(
    await ciProductionRevision(
      head,
      head,
      {
        ...env,
        GITHUB_SHA: head,
        GITHUB_EVENT_NAME: "push",
        GITHUB_REF: "refs/heads/main",
      },
      f.fetcher,
    ),
  ).toBe(sha);
});
test("wrong target, local execution, reruns and other repositories never query GitHub", async () => {
  const f = fixture();
  for (const change of [
    { GITHUB_SHA: head },
    { GITHUB_ACTIONS: "false" },
    { GITHUB_RUN_ATTEMPT: "2" },
    { GITHUB_REPOSITORY: "other/repo" },
    { GITHUB_EVENT_NAME: "pull_request_target" },
  ]) {
    expect(
      await ciProductionRevision(
        target,
        head,
        { ...env, ...change },
        f.fetcher,
      ),
    ).toBeUndefined();
  }
  expect(f.fetcher).not.toHaveBeenCalled();
});
test("reject stale, ambiguous, incomplete and unrelated observations", async () => {
  for (const change of [
    { created_at: new Date(Date.now() - 181000).toISOString() },
    { created_at: "bad" },
    { head_branch: "feature" },
    { path: "other" },
    { event: "push" },
    { run_attempt: 2 },
    { display_title: "Identity for CI 24 " + head },
    { display_title: "Identity for CI 23 " + main },
    { conclusion: "failure" },
  ]) {
    const f = fixture();
    Object.assign(f.run, change);
    expect(
      await ciProductionRevision(target, head, env, f.fetcher),
    ).toBeUndefined();
  }
  const f = fixture();
  f.runs.push(f.run);
  expect(
    await ciProductionRevision(target, head, env, f.fetcher),
  ).toBeUndefined();
  for (const change of [
    { name: "Production bad" },
    { head_sha: head },
    { run_id: 95 },
    { conclusion: "skipped" },
  ]) {
    const g = fixture();
    Object.assign(g.jobs[1], change);
    expect(
      await ciProductionRevision(target, head, env, g.fetcher),
    ).toBeUndefined();
  }
  expect(
    await ciProductionRevision(
      target,
      head,
      env,
      async () => new Response("private", { status: 429 }),
    ),
  ).toBeUndefined();
});

function provider(change: Record<string, unknown> = {}) {
  let reads = 0;
  const id = "dpl_current";
  return jest.fn(async (path: string) => {
    if (path.startsWith("/v9/"))
      return {
        id: projectId,
        accountId: teamId,
        targets: {
          production: { id: ++reads === 2 ? (change.after ?? id) : id },
        },
        ...(change.project as object),
      };
    if (path.startsWith("/v13/"))
      return {
        id,
        projectId,
        target: "production",
        readyState: "READY",
        meta: { releaseSha: sha },
        ...(change.deployment as object),
      };
    return {
      alias: path.split("/").pop(),
      deploymentId: id,
      projectId,
      ...(change.alias as object),
    };
  });
}
test("require exact project, ready deployment, both aliases and stable production target", async () => {
  const read = provider();
  expect(await observeProduction(read)).toBe(sha);
  expect(read.mock.calls.map(([path]) => path)).toEqual([
    `/v9/projects/${projectId}`,
    "/v13/deployments/dpl_current",
    "/v4/aliases/tullyelly.com",
    "/v4/aliases/www.tullyelly.com",
    `/v9/projects/${projectId}`,
  ]);
  for (const change of [
    { project: { accountId: "other" } },
    { project: { link: {} } },
    { after: "dpl_other" },
    { deployment: { readyState: "BUILDING" } },
    { deployment: { projectId: "other" } },
    { deployment: { target: "preview" } },
    { deployment: { meta: { releaseSha: "unknown" } } },
    { alias: { deploymentId: "dpl_other" } },
    { alias: { alias: "www.tullyelly.com" } },
  ]) {
    await expect(observeProduction(provider(change))).rejects.toThrow();
  }
});
test("only the default branch reader sees the read token and it never consumes PR artifacts", () => {
  const workflow = readFileSync(
    ".github/workflows/ci-production-identity.yml",
    "utf8",
  );
  for (const text of [
    "types: [requested]",
    "github.ref == 'refs/heads/main'",
    "ref: ${{ github.sha }}",
    "name: release-dispatch",
    "deployment: false",
    "persist-credentials: false",
    "package-manager-cache: false",
  ])
    expect(workflow).toContain(text);
  expect(workflow.match(/secrets\./g)).toHaveLength(1);
  expect(workflow).not.toMatch(
    /download-artifact|actions\/cache|npm |write|pull_request_target/,
  );
  expect(readFileSync(".github/workflows/ci.yml", "utf8")).not.toContain(
    "VERCEL_RELEASE_READ_TOKEN",
  );
});
