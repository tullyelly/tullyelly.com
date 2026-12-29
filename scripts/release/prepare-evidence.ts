/** Read-only preparation; no deploy credential, production build or secret retrieval. */
import {
  productionIdentity,
  projectId,
  teamId,
} from "./production-identity.mjs";
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { z } from "zod";
import { githubApi, verifyChildDispatch } from "./app";
import {
  codeGuard,
  codeMetadataRequest,
  missingConfiguration,
} from "./code-diagnostics";
import { assertVercelProject, settingsDigest, sha256 } from "./manifest";
import { reportCodeEvent, reportCodeFailure } from "./code-report";
import { sourceArchiveDigest } from "./code-source";
import { planPublicationChecks } from "./code-publication-plan";
import {
  blockingCompatibilityRisks,
  configurationEvidence,
  changedCompatibility,
  nativeEvidenceSchema,
  nativeSettingsSchema,
  trustedRequiredCi,
} from "./native-evidence";

import { readAnalyticsIntent } from "./analytics-intent";
import { classifyContent } from "./content-profile";

const required = (key: string) => {
  const value = process.env[key];
  if (!value) throw missingConfiguration(key);
  return value;
};

async function main() {
  const commit = z
    .string()
    .regex(/^[a-f0-9]{40}$/)
    .parse(required("RELEASE_SHA"));
  if (commit !== required("GITHUB_SHA"))
    throw new Error("code.evidence-revision");
  await codeGuard("github.child-dispatch", () =>
    verifyChildDispatch(process.env),
  );
  // Token exists only in this reviewed GET-only provider step; dependencies installed earlier.
  const token = required("VERCEL_RELEASE_READ_TOKEN");
  delete process.env.VERCEL_RELEASE_READ_TOKEN;
  const read = (path: string) =>
    codeMetadataRequest(
      `https://api.vercel.com${path}${path.includes("?") ? "&" : "?"}teamId=${teamId}`,
      token,
    );
  const [rawProject, environment] = await Promise.all([
    read(`/v9/projects/${projectId}`),
    read(`/v10/projects/${projectId}/env`),
  ]);
  const project = z.record(z.string(), z.unknown()).parse(rawProject);
  const settings = nativeSettingsSchema.parse(
    Object.fromEntries(
      Object.keys(nativeSettingsSchema.shape).map((key) => [
        key,
        project[key] ?? null,
      ]),
    ),
  );
  const id = z
    .object({
      targets: z.object({
        production: z.object({ id: z.string().regex(/^dpl_[A-Za-z0-9]+$/) }),
      }),
    })
    .parse(project).targets.production.id;
  const vercel = {
    projectId,
    teamId,
    productionDeploymentId: id,
    productionHost: "tullyelly.com" as const,
    settings,
    settingsSha256: settingsDigest(settings),
  };
  assertVercelProject(project, { vercel });
  if (Array.isArray(project.deployHooks) && project.deployHooks.length)
    throw new Error("code.deploy-hooks-present");
  // Always re-read provider identity independently of CI.
  const applicationSha: string = await productionIdentity(id, read);
  const compatibility = changedCompatibility(applicationSha, commit);
  const profile = classifyContent(applicationSha, commit);
  const ci = await trustedRequiredCi(
    commit,
    required("GH_TOKEN"),
    githubApi,
    profile.profile,
  );
  console.log(`Validation profile: ${profile.profile}; ${profile.reason}`);
  const analytics = readAnalyticsIntent(commit);
  if (analytics.intent.collectionEnabled)
    compatibility.risks = [
      ...new Set([...compatibility.risks, "analytics-activation" as const]),
    ].sort();
  const evidence = nativeEvidenceSchema.parse({
    version: 4,
    kind: "native-source",
    operation: "deploy",
    commit,
    collectionEnabled: analytics.intent.collectionEnabled,
    analyticsIntentSha256: analytics.sha256,
    analyticsReadiness: analytics.intent.manualReadiness,
    workflow: {
      sha: required("GITHUB_SHA"),
      runId: required("GITHUB_RUN_ID"),
      runAttempt: required("GITHUB_RUN_ATTEMPT"),
    },
    source: { sha256: sourceArchiveDigest(commit) },
    ci,
    vercel,
    baseline: { applicationSha },
    config: configurationEvidence(project, environment),
    compatibility,
    publication: planPublicationChecks(applicationSha, commit),
  });
  const bytes = JSON.stringify(evidence, null, 2) + "\n",
    evidenceSha256 = sha256(bytes);
  mkdirSync(".cache", { recursive: true });
  writeFileSync(
    process.env.RELEASE_EVIDENCE_PATH ?? ".cache/release-evidence.json",
    bytes,
  );
  reportCodeEvent({
    event: "context",
    revision: commit,
    targetRevision: commit,
    operation: "deploy",
    evidenceSha256,
    sourceSha256: evidence.source.sha256,
    settingsSha256: vercel.settingsSha256,
    previousDeployment: id,
    ciRunId: ci.runId,
    validationProfile: ci.validationProfile ?? "application",
    workflowRunId: evidence.workflow.runId,
    workflowRunAttempt: evidence.workflow.runAttempt,
    workflowRevision: evidence.workflow.sha,
    analyticsIntendedEnabled: evidence.collectionEnabled,
    analyticsIntentSha256: evidence.analyticsIntentSha256,
    analyticsDevelopmentReference:
      evidence.analyticsReadiness?.development.reference,
    analyticsProductionReference:
      evidence.analyticsReadiness?.production.reference,
    analyticsTargetSha256: evidence.analyticsReadiness?.targetSha256,
    compatibilityRisks: compatibility.risks,
    changedPaths: compatibility.changedPaths,
    schemaDeferralSha256: compatibility.schemaDeferral
      ? sha256(JSON.stringify(compatibility.schemaDeferral))
      : undefined,
  });
  if (process.env.GITHUB_OUTPUT)
    appendFileSync(
      process.env.GITHUB_OUTPUT,
      `evidence_sha256=${evidenceSha256}\n`,
    );
  console.log(
    `Native source release evidence ${evidenceSha256}; exact successful CI run ${ci.runId}; baseline ${id}.`,
  );
  if (
    blockingCompatibilityRisks(
      compatibility.risks,
      !!compatibility.schemaDeferral,
      evidence.collectionEnabled && !!evidence.analyticsReadiness,
    ).length
  )
    throw new Error("code.sensitive-compatibility-review");
  // Prove the evidence source matches the checked-out immutable tree. Generated
  // dependency files in this preparation checkout are never uploaded to Vercel.
  if (
    execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim() !==
    commit
  )
    throw new Error("code.application-sha");
}
main().catch((error: unknown) => {
  console.error(
    JSON.stringify({
      event: "code-release-evidence-failure",
      ...reportCodeFailure("production.check", error),
    }),
  );
  process.exitCode = 1;
});
