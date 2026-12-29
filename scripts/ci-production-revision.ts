import { z } from "zod";

const repository = "tullyelly/tullyelly.com";
const workflow = "ci-production-identity.yml";
const revision = /^[0-9a-f]{40}$/;
const success = {
  status: z.literal("completed"),
  conclusion: z.literal("success"),
};
const runs = z.object({
  workflow_runs: z.array(
    z.object({
      id: z.number().int().positive(),
      display_title: z.string(),
      created_at: z.string(),
      path: z.string(),
      event: z.string(),
      head_branch: z.string().nullable(),
      head_sha: z.string(),
      run_attempt: z.number(),
      status: z.string(),
      conclusion: z.string().nullable(),
      repository: z.object({ full_name: z.string() }),
    }),
  ),
});

// Only public API metadata. No artifacts, credentials, PR-supplied URLs or SHA overrides.
export async function ciProductionRevision(
  target: string,
  head: string,
  env: NodeJS.ProcessEnv,
  fetcher: typeof fetch,
) {
  const id = env.GITHUB_RUN_ID;
  if (
    env.GITHUB_ACTIONS !== "true" ||
    env.GITHUB_REPOSITORY !== repository ||
    env.GITHUB_WORKFLOW !== "CI" ||
    env.GITHUB_RUN_ATTEMPT !== "1" ||
    !id ||
    !/^[1-9]\d*$/.test(id) ||
    target !== env.GITHUB_SHA ||
    !revision.test(target) ||
    !revision.test(head) ||
    !(
      (env.GITHUB_EVENT_NAME === "push" &&
        env.GITHUB_REF === "refs/heads/main" &&
        head === target) ||
      (env.GITHUB_EVENT_NAME === "pull_request" &&
        env.GITHUB_BASE_REF === "main" &&
        /^refs\/pull\/\d+\/merge$/.test(env.GITHUB_REF ?? ""))
    )
  )
    return;
  try {
    const signal = AbortSignal.timeout(8000);
    const read = async (path: string) => {
      const response = await fetcher(
        `https://api.github.com/repos/${repository}/actions/${path}`,
        {
          redirect: "error",
          cache: "no-store",
          signal,
        },
      );
      if (response.status !== 200 || response.redirected) throw new Error();
      return response.json();
    };
    const list = runs.parse(
      await read(
        `workflows/${workflow}/runs?event=workflow_run&branch=main&per_page=20`,
      ),
    );
    const matches = list.workflow_runs.filter(
      (run) => run.display_title === `Identity for CI ${id} ${head}`,
    );
    if (matches.length !== 1) return;
    const run = matches[0];
    if (
      run.path !== `.github/workflows/${workflow}` ||
      run.event !== "workflow_run" ||
      run.repository.full_name !== repository ||
      run.head_branch !== "main" ||
      !revision.test(run.head_sha) ||
      run.run_attempt !== 1 ||
      run.status !== "completed" ||
      run.conclusion !== "success"
    )
      return;
    const { jobs } = z
      .object({
        total_count: z.literal(2),
        jobs: z
          .array(
            z.object({
              ...success,
              name: z.string(),
              run_id: z.literal(run.id),
              head_sha: z.literal(run.head_sha),
            }),
          )
          .length(2),
      })
      .parse(await read(`runs/${run.id}/attempts/1/jobs`));
    const age = Date.now() - Date.parse(run.created_at);
    if (
      !(age >= 0 && age <= 180000) ||
      !jobs.some((job) => job.name === "observe")
    )
      return;
    return jobs
      .map((job) => /^Production ([0-9a-f]{40})$/.exec(job.name)?.[1])
      .find(Boolean);
  } catch {
    return;
  }
}
