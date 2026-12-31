import { approvals, pilot, requireApproval } from "./writer-groups";
import { inspectGroup } from "./group-inspect";
import {
  installedDomain,
  experiencesCandidate,
  requireDevelopmentPolicy,
  installedProfile,
  checkEnrollment,
  type InstalledDomain,
} from "./profiles";
/** Bundled and installed under a separate locked OS identity; never run from checkout. */
import {
  constants,
  openSync,
  closeSync,
  readFileSync,
  fstatSync,
  lstatSync,
  realpathSync,
  writeSync,
  fsyncSync,
} from "node:fs";
import { createHash } from "node:crypto";
import { userInfo } from "node:os";
import { Client } from "pg";
import { readOperationInput } from "./cli-input";
import { execFileSync } from "node:child_process";
import {
  strictConnection,
  experiencesDevelopmentConnection,
  requireGroupTls,
  assertReviewedPolicies,
  assertRoutineExecutionPolicy,
} from "./security";
import {
  nativePolicySql,
  definerDependencySql,
  cardattackDefinerDependencySql,
} from "./catalog";
import { z } from "zod";
import { BricksLogError, safeBricksError } from "../../lib/bricks-logging";
import type { DatabaseSession, ProtectedContext } from "./engine";
import type { z as Zod } from "zod";
export interface HostOperation {
  operation: string;
  requestId?: string;
}
export interface HostProfile<T extends HostOperation> {
  domain: InstalledDomain | "experiences-dev";
  schema: Zod.ZodType<T>;
  execute(
    context: ProtectedContext,
    request: T,
  ): Promise<Record<string, unknown>>;
}
const sha = (data: string | Buffer) =>
  createHash("sha256").update(data).digest("hex");
const policySchema = z
  .object({
    version: z.literal(1),
    allowedUid: z.number().int().positive(),
    actorId: z.string().uuid(),
    manifestSha: z.string().regex(/^[a-f0-9]{64}$/),
    environment: z.enum(["development", "production"]),
    readEnabled: z.boolean(),
    writeEnabled: z.boolean(),
    developmentProofEnabled: z.boolean(),
    expiresAt: z.string().datetime(),
    approvals: approvals.optional(),
  })
  .strict();
const manifestSchema = z
  .object({
    version: z.literal(1),
    domain: installedDomain.or(z.literal("experiences-dev")).optional(),
    groupVersion: z.literal(1).optional(),
    operations: z
      .tuple([
        z.literal("card.lcs.save.v1"),
        z.literal("experience.postal.save.v1"),
      ])
      .optional(),
    sourceCommit: z.string(),
    sourceDirty: z.boolean(),
    nodeSha: z.string(),
    runnerSha: z.string(),
    launcherSha: z.string(),
    lockSha: z.string(),
    functions: z.array(
      z.object({
        schema: z.string(),
        name: z.string(),
        bodySha: z.string(),
        bodyCrlfSha: z.string().optional(),
        args: z.string(),
        returns: z.number(),
        owner: z.string(),
        definer: z.boolean(),
        config: z.array(z.string()).nullable(),
      }),
    ),
    guardSha: z.string(),
    definerPins: z.record(z.string(), z.string()),
    nativePins: z.record(z.string(), z.string()),
    hostPins: z.record(z.string(), z.array(z.string())),
  })
  .strict();
function protectedBytes(file: string, kind: "config" | "artifact") {
  if (realpathSync(file) !== file)
    throw new BricksLogError("PROTECTED_PATH_REQUIRED");
  // Every ancestor, including /opt and /etc, must deny non-root writes.
  for (
    let parent = file.slice(0, file.lastIndexOf("/"));
    parent;
    parent = parent.slice(0, parent.lastIndexOf("/"))
  ) {
    const s = lstatSync(parent);
    if (s.uid !== 0 || (s.mode & 0o022) !== 0)
      throw new BricksLogError("PROTECTED_PARENT_REQUIRED");
  }
  const fd = openSync(file, constants.O_RDONLY | constants.O_NOFOLLOW);
  try {
    const s = fstatSync(fd);
    if (
      !s.isFile() ||
      s.uid !== 0 ||
      s.nlink !== 1 ||
      (s.mode & 0o022) !== 0 ||
      (kind === "config" &&
        ((s.mode & 0o777) !== 0o640 || s.gid !== process.getgid?.())) ||
      s.size > 128 * 1024 * 1024
    )
      throw new BricksLogError("PROTECTED_FILE_REQUIRED");
    return readFileSync(fd);
  } finally {
    closeSync(fd);
  }
}
const catalogSql = `SELECT n.nspname AS schema,p.proname AS name,p.prosrc AS body,p.proargtypes::text AS args,p.prorettype::integer AS returns,p.prosecdef AS definer,p.proconfig AS config,pg_catalog.pg_get_userbyid(p.proowner) AS owner,l.lanname AS language,p.provolatile AS volatility,p.proparallel AS parallel,p.proleakproof AS leakproof,p.prokind AS kind
 FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace JOIN pg_catalog.pg_language l ON l.oid=p.prolang WHERE n.nspname=ANY($1::text[]) OR (n.nspname='dojo' AND p.proname='audit_stamp_generic') ORDER BY n.nspname,p.proname`;
export async function runProtected<T extends HostOperation>(
  profile: HostProfile<T>,
) {
  const domain = profile.domain;
  const ROOT = `/opt/tullyelly-automation/${domain}`;
  const {
    config: CONFIG,
    secret: SECRET,
    audit: AUDIT,
    api,
    privateSchema,
    service,
    health: healthSql,
    inputBytes,
  } = domain === "experiences-dev"
    ? experiencesCandidate
    : installedProfile(domain);
  if (process.argv.length !== 2)
    throw new BricksLogError("ARGUMENTS_FORBIDDEN");
  if (
    userInfo().username !== service ||
    !process.getuid?.() ||
    process.env.SUDO_COMMAND !== `/usr/local/sbin/${service}`
  )
    throw new BricksLogError("PROTECTED_IDENTITY_REQUIRED");
  const policy = () =>
    policySchema.parse(JSON.parse(protectedBytes(CONFIG, "config").toString()));
  const original = policy();
  if (domain === "experiences-dev") requireDevelopmentPolicy(original);
  const passwd = readFileSync("/etc/passwd", "utf8")
    .split("\n")
    .map((line) => line.split(":"));
  const caller = passwd.find((row) => Number(row[2]) === original.allowedUid);
  const serviceGroup = readFileSync("/etc/group", "utf8")
    .split("\n")
    .map((line) => line.split(":"))
    .find((row) => Number(row[2]) === process.getgid?.());
  if (
    !caller ||
    Number(caller[3]) === process.getgid?.() ||
    !serviceGroup ||
    serviceGroup[3] ||
    process.getgroups?.().some((gid) => gid !== process.getgid?.())
  )
    throw new BricksLogError("OS_ISOLATION_DRIFT");
  const privateDir = lstatSync(CONFIG.slice(0, CONFIG.lastIndexOf("/")));
  if (
    privateDir.uid !== 0 ||
    privateDir.gid !== process.getgid?.() ||
    (privateDir.mode & 0o777) !== 0o750
  )
    throw new BricksLogError("PRIVATE_CONFIGURATION_BOUNDARY_REQUIRED");
  const manifestBytes = protectedBytes(`${ROOT}/manifest.json`, "artifact");
  if (sha(manifestBytes) !== original.manifestSha)
    throw new BricksLogError("ARTIFACT_NOT_APPROVED");
  const manifest = manifestSchema.parse(JSON.parse(manifestBytes.toString()));
  if ((manifest.domain ?? "bricks") !== domain)
    throw new BricksLogError("WRONG_OPERATION_ARTIFACT");
  if (
    domain === "experiences-dev" &&
    (manifest.groupVersion !== 1 ||
      !manifest.operations ||
      Object.keys(manifest.hostPins).join() !== "development")
  )
    throw new BricksLogError("WRONG_OPERATION_ARTIFACT");
  if (manifest.sourceDirty) throw new BricksLogError("UNCOMMITTED_ARTIFACT");
  const checkArtifact = async () => {
    if (
      sha(protectedBytes(`${ROOT}/guard.py`, "artifact")) !== manifest.guardSha
    )
      throw new BricksLogError("ARTIFACT_TAMPERED");
    try {
      execFileSync("/usr/bin/python3", ["-I", `${ROOT}/guard.py`], {
        env: { PATH: "/usr/bin:/bin", NODE_ENV: "production" },
        stdio: "ignore",
        timeout: 3000,
      });
    } catch {
      throw new BricksLogError("PRIVATE_ACL_CHECK_FAILED");
    }

    if (
      sha(protectedBytes(`${ROOT}/runner.cjs`, "artifact")) !==
        manifest.runnerSha ||
      sha(protectedBytes(`${ROOT}/node`, "artifact")) !== manifest.nodeSha ||
      sha(protectedBytes(`/usr/local/sbin/${service}`, "artifact")) !==
        manifest.launcherSha ||
      sha(protectedBytes(`${ROOT}/package-lock.json`, "artifact")) !==
        manifest.lockSha ||
      sha(protectedBytes(`${ROOT}/manifest.json`, "artifact")) !==
        original.manifestSha
    )
      throw new BricksLogError("ARTIFACT_TAMPERED");
  };
  let requestedOperation: string | undefined;
  const authorize = async (write: boolean) => {
    const p = policy();
    if (domain === "experiences-dev") {
      requireDevelopmentPolicy(p);
      requireApproval(requestedOperation, original.approvals, p.approvals);
      if (
        p.developmentProofEnabled !== original.developmentProofEnabled ||
        p.allowedUid !== original.allowedUid ||
        p.expiresAt !== original.expiresAt
      )
        throw new BricksLogError("OWNER_DISABLED_OR_REVOKED");
    }
    if (
      p.manifestSha !== original.manifestSha ||
      p.environment !== original.environment ||
      p.actorId !== original.actorId ||
      Number(process.env.SUDO_UID) !== p.allowedUid ||
      new Date(p.expiresAt).getTime() <= new Date().getTime() ||
      (requestedOperation === "development.verify.v1" &&
        !p.developmentProofEnabled) ||
      !p.readEnabled ||
      (write && !p.writeEnabled)
    )
      throw new BricksLogError("OWNER_DISABLED_OR_REVOKED");
  };
  const auditDir = lstatSync(AUDIT.slice(0, AUDIT.lastIndexOf("/")));
  if (
    auditDir.uid !== 0 ||
    (auditDir.mode & 0o022) !== 0 ||
    realpathSync(AUDIT) !== AUDIT
  )
    throw new BricksLogError("PROTECTED_AUDIT_REQUIRED");
  const auditFd = openSync(
    AUDIT,
    constants.O_WRONLY | constants.O_APPEND | constants.O_NOFOLLOW,
  );
  const stat = fstatSync(auditFd);
  if (
    !stat.isFile() ||
    stat.uid !== process.getuid() ||
    (stat.mode & 0o077) !== 0 ||
    stat.nlink !== 1
  )
    throw new BricksLogError("DURABLE_AUDIT_REQUIRED");
  const audit = (event: Record<string, unknown>) => {
    const bytes = Buffer.from(
      JSON.stringify({
        ...event,
        actor:
          Number(process.env.SUDO_UID) === original.allowedUid
            ? original.actorId
            : null,
        at: new Date().toISOString(),
      }) + "\n",
    );
    if (writeSync(auditFd, bytes) !== bytes.length)
      throw new BricksLogError("AUDIT_FAILED");
    fsyncSync(auditFd);
  };
  const context: ProtectedContext = {
    development:
      original.environment === "development" &&
      original.developmentProofEnabled,
    authorize,
    checkArtifact,
    audit,
    async open() {
      const secret = JSON.parse(protectedBytes(SECRET, "config").toString());
      const db = new Client(
        domain === "experiences-dev"
          ? experiencesDevelopmentConnection(
              secret,
              manifest.hostPins.development,
            )
          : strictConnection(
              secret,
              original.environment,
              manifest.hostPins[original.environment],
              domain,
            ),
      );
      try {
        await db.connect();
        if (domain === "experiences-dev") requireGroupTls(db.connection.stream);
        await db.query("SET search_path=pg_catalog,pg_temp");
        if (domain === "cardattack")
          await db.query("SET default_transaction_isolation='read committed'");
        return db as unknown as DatabaseSession;
      } catch (error) {
        await db.end().catch(() => undefined);
        throw error;
      }
    },
    async inspect(db) {
      if (domain === "experiences-dev") {
        const op = pilot.parse(requestedOperation);
        return inspectGroup(
          db,
          op,
          requireApproval(op, original.approvals, policy().approvals),
        );
      }
      // Compare code before calling a SECURITY DEFINER routine. No trust in a
      // potentially replaced health function to attest to its own code.
      const actual = (await db.query(catalogSql, [[api, privateSchema]])).rows;
      if (actual.length !== manifest.functions.length)
        throw new BricksLogError("DATABASE_CODE_DRIFT");
      for (const f of manifest.functions) {
        const a = actual.find(
          (a) => a.schema === f.schema && a.name === f.name,
        );
        if (
          !a ||
          (sha(String(a.body)) !== f.bodySha &&
            sha(String(a.body)) !== f.bodyCrlfSha) ||
          a.args !== f.args ||
          a.returns !== f.returns ||
          a.owner !== f.owner ||
          a.definer !== f.definer ||
          JSON.stringify(a.config) !== JSON.stringify(f.config)
        )
          throw new BricksLogError("DATABASE_CODE_DRIFT");
        assertRoutineExecutionPolicy(a);
      }
      const native = (await db.query(nativePolicySql)).rows[0]?.hash;
      const dependencies = (
        await db.query(
          domain === "bricks"
            ? definerDependencySql
            : cardattackDefinerDependencySql,
        )
      ).rows[0]?.hash;
      assertReviewedPolicies(
        { native, dependencies },
        {
          native: manifest.nativePins[original.environment],
          dependencies: manifest.definerPins[original.environment],
        },
      );
      const health = (await db.query(healthSql)).rows[0]?.result as Record<
        string,
        unknown
      >;
      checkEnrollment(health?.expiresAt);
      const branch =
        original.environment === "production"
          ? "br-withered-snow-aea0yck6"
          : "br-crimson-fog-ae22ws22";
      if (
        health?.branch !== branch ||
        health.database !== "tullyelly_db" ||
        health.project !== "rough-bush-94516855" ||
        health.login !==
          (original.environment === "production"
            ? `${domain}_runtime_prod`
            : `${domain}_runtime_dev`) ||
        health.actor !== original.actorId ||
        health.clientEnabled !== true ||
        health.readEnabled !== true ||
        !Array.isArray(health.issues) ||
        health.issues.length
      )
        throw new BricksLogError("DATABASE_SECURITY_NOT_READY");
      return health;
    },
  };
  try {
    const value = await readOperationInput("envelope", inputBytes);
    const request = profile.schema.parse(value);
    requestedOperation = request.operation;
    const result = await profile.execute(context, request);
    console.log(
      JSON.stringify(
        request.operation === "health.v1"
          ? { ...result, runnerWriteEnabled: policy().writeEnabled }
          : result,
      ),
    );
  } catch (error) {
    audit({ operation: domain, outcome: safeBricksError(error).error });
    throw error;
  } finally {
    closeSync(auditFd);
  }
}
