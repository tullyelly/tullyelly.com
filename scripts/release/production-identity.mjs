// Shared by protected release preparation and the dependency-free main reader.
export const projectId = "prj_lyZDCv46lEtMMZ4mCsuhjxxc0ACU";
export const teamId = "team_pB5TcLa7apLtPAiVrRbcjBG3";
const hosts = ["tullyelly.com", "www.tullyelly.com"];

export async function productionIdentity(id, read) {
  if (typeof id !== "string" || !/^dpl_[A-Za-z0-9]+$/.test(id))
    throw new Error("code.previous-application-identity");
  const deployment = await read(`/v13/deployments/${id}`);
  const meta = deployment?.meta;
  const sha = meta?.gitCommitSha ?? meta?.githubCommitSha ?? meta?.releaseSha;
  if (
    deployment?.id !== id ||
    deployment.projectId !== projectId ||
    deployment.target !== "production" ||
    deployment.readyState !== "READY" ||
    typeof sha !== "string" ||
    !/^[a-f0-9]{40}$/.test(sha)
  )
    throw new Error("code.previous-application-identity");
  const aliases = await Promise.all(
    hosts.map((host) => read(`/v4/aliases/${host}`)),
  );
  for (const [index, alias] of aliases.entries()) {
    if (
      alias?.alias !== hosts[index] ||
      alias.projectId !== projectId ||
      alias.deploymentId !== id
    )
      throw new Error("code.domain-drift");
  }
  return sha;
}

export async function observeProduction(read) {
  const target = async () => {
    const project = await read(`/v9/projects/${projectId}`);
    if (
      project?.id !== projectId ||
      project.accountId !== teamId ||
      project.link != null
    )
      throw new Error("code.production-drift");
    return project.targets?.production?.id;
  };
  const id = await target();
  const sha = await productionIdentity(id, read);
  if ((await target()) !== id) throw new Error("code.production-drift");
  return sha;
}
