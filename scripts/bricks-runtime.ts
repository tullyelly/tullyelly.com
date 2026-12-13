import { constants } from "node:fs";
import { open, lstat, realpath, readFile } from "node:fs/promises";
import { homedir, userInfo } from "node:os";
import { dirname, isAbsolute, join, resolve } from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { parse as parseEnv } from "dotenv";
import { z } from "zod";
import {
  BricksLogError,
  bricksLogSchema,
  readBricksLog,
  saveBricksLog,
  type BricksPool,
  type BricksReceipt,
} from "../lib/bricks-logging";

export const bricksRoot = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "..",
);
export const operationFiles = [
  "lib/bricks-logging.ts",
  "scripts/bricks-runtime.ts",
  "scripts/bricks-log.ts",
  "scripts/bricks-mcp.ts",
  "scripts/bricks-configure.ts",
  "db/pool.ts",
  "db/assert-database-url.ts",
  "lib/env.ts",
  "lib/db-url.ts",
  "lib/escape-hatches.ts",
];
export async function operationDigest(root = bricksRoot) {
  const hash = createHash("sha256");
  for (const path of operationFiles)
    hash
      .update(path)
      .update("\0")
      .update(await readFile(join(root, path)))
      .update("\0");
  return hash.digest("hex");
}
const launchedOperationDigest = operationDigest();

const policySchema = z
  .object({
    enabled: z.boolean(),
    ownerUid: z.number().int().positive(),
    ownerName: z.string().min(1),
    envFile: z.string().refine(isAbsolute),
    operationDigest: z.string().regex(/^[a-f0-9]{64}$/),
  })
  .strict();
export type BricksPolicy = z.infer<typeof policySchema>;

/** The local OS session is the authenticated principal, never a caller's actor field.
 * This is a local Cipher delegation; it is not a remote NextAuth credential.
 */
export async function authorizeBricksOwner(
  options: {
    filename?: string;
    uid?: number;
    username?: string;
    digest?: () => Promise<string>;
  } = {},
): Promise<BricksPolicy> {
  const filename =
    options.filename ??
    join(homedir(), ".config", "tullyelly", "bricks-logging.json");
  const uid = options.uid ?? process.getuid?.();
  const username = options.username ?? userInfo().username;
  if (!uid || process.env.BRICKS_LOGGING_DISABLED === "true")
    throw new BricksLogError("LOGGING_DISABLED");
  try {
    const folder = await lstat(dirname(filename));
    if (
      !folder.isDirectory() ||
      folder.uid !== uid ||
      (folder.mode & 0o077) !== 0 ||
      (await realpath(dirname(filename))) !== dirname(filename)
    )
      throw new Error();
    const handle = await open(
      filename,
      constants.O_RDONLY | constants.O_NOFOLLOW,
    );
    let raw: string;
    try {
      const stat = await handle.stat();
      if (
        !stat.isFile() ||
        stat.uid !== uid ||
        (stat.mode & 0o077) !== 0 ||
        stat.size > 8192
      )
        throw new Error();
      raw = await handle.readFile("utf8");
    } finally {
      await handle.close();
    }
    const parsed = policySchema.safeParse(JSON.parse(raw));
    if (
      !parsed.success ||
      !parsed.data.enabled ||
      parsed.data.ownerUid !== uid ||
      parsed.data.ownerName !== username
    )
      throw new Error();
    const currentDigest = await (options.digest ?? operationDigest)();
    if (!options.digest && currentDigest !== (await launchedOperationDigest))
      throw new BricksLogError("RESTART_AFTER_OPERATION_CHANGE");
    if (parsed.data.operationDigest !== currentDigest)
      throw new BricksLogError("OPERATION_REVIEW_REQUIRED");
    return parsed.data;
  } catch (error) {
    if (error instanceof BricksLogError) throw error;
    throw new BricksLogError("OWNER_ENABLEMENT_REQUIRED");
  }
}

function actor(policy: BricksPolicy) {
  return `local-owner:${policy.ownerUid}:${policy.ownerName}`;
}
function audit(event: Record<string, unknown>) {
  // Existing console logging facility; no additional database audit writes.
  process.stderr.write(
    `${JSON.stringify({ ...event, at: new Date().toISOString() })}\n`,
  );
}
function escapeMdx(value: string) {
  return value
    .replace(
      /[&<>{}*_`\[\]\\#!|~]/g,
      (character) => `&#${character.charCodeAt(0)};`,
    )
    .replace(/\u2014/g, ";");
}
export function bricksMdx(
  input: {
    legoId: string;
    buildDate: string;
    bags: string;
    status: "finished" | "in-progress";
    setName?: string;
  },
  receipt?: BricksReceipt,
) {
  const name = receipt?.set_name ?? input.setName ?? `LEGO ${input.legoId}`;
  return `<ReleaseSection alterEgo="unclejimmy" bricks="${input.legoId}">\n  ${escapeMdx(name)}; bags: ${escapeMdx(receipt?.bags ?? input.bags)} on ${input.buildDate}. The set is ${input.status === "finished" ? "finished" : "still in progress"}.\n</ReleaseSection>`;
}

let loadedEnvFile: string | undefined;
let closePool: (() => Promise<void>) | undefined;
export async function closeBricksRuntime() {
  await closePool?.();
  closePool = undefined;
}
export function assertBricksRuntimeEnvironment(
  env: Readonly<Record<string, string | undefined>>,
) {
  if (
    env.NODE_ENV !== "production" ||
    /^(1|true|yes)$/i.test(env.SKIP_DB ?? "") ||
    /^(1|true|yes)$/i.test(env.E2E_MODE ?? "") ||
    /^(1|true|yes)$/i.test(env.NEXT_E2E ?? "") ||
    env.NEXT_PHASE === "phase-production-build"
  )
    throw new BricksLogError("UNSAFE_RUNTIME");
  let approvedUrl = false;
  try {
    const url = new URL(env.DATABASE_URL ?? "");
    approvedUrl =
      ["postgres:", "postgresql:"].includes(url.protocol) &&
      url.hostname.endsWith(".neon.tech") &&
      url.pathname === "/tullyelly_db" &&
      decodeURIComponent(url.username) === "tullyelly_admin" &&
      (!url.port || url.port === "5432");
  } catch {
    /* Never expose configuration values. */
  }
  if (!approvedUrl) throw new BricksLogError("WRONG_PRODUCTION_CONFIGURATION");
}

async function productionPool(policy: BricksPolicy) {
  // Never accept an environment path/URL from the photo, tool input or arguments.
  if (loadedEnvFile && loadedEnvFile !== policy.envFile)
    throw new BricksLogError("RESTART_AFTER_CONFIGURATION_CHANGE");
  if (!loadedEnvFile) {
    const handle = await open(
      policy.envFile,
      constants.O_RDONLY | constants.O_NOFOLLOW,
    );
    try {
      const stat = await handle.stat();
      if (
        !stat.isFile() ||
        stat.uid !== policy.ownerUid ||
        (stat.mode & 0o077) !== 0 ||
        stat.size > 65536 ||
        (await realpath(policy.envFile)) !== policy.envFile
      )
        throw new BricksLogError("PRIVATE_DATABASE_CONFIGURATION_REQUIRED");
      const env = parseEnv(await handle.readFile("utf8"));
      if (!env.DATABASE_URL)
        throw new BricksLogError("EXISTING_DATABASE_CONFIGURATION_UNAVAILABLE");
      process.env.DATABASE_URL = env.DATABASE_URL;
    } finally {
      await handle.close();
    }
    loadedEnvFile = policy.envFile;
  }
  assertBricksRuntimeEnvironment(process.env);
  // Production URL checks apply even outside Vercel; preserve the shared pool.
  const { assertValidDatabaseUrl } = await import("../db/assert-database-url");
  assertValidDatabaseUrl(process.env.DATABASE_URL ?? null, {
    ...process.env,
    VERCEL_ENV: "production",
  });
  const { getPool } = await import("../db/pool");
  const pool = getPool();
  closePool = pool.end ? () => pool.end!() : undefined;
  if (!("connect" in pool) || typeof pool.connect !== "function")
    throw new BricksLogError("TRANSACTION_CONNECTION_UNAVAILABLE");
  return pool as unknown as BricksPool;
}

export const bricksReadSchema = bricksLogSchema
  .pick({ legoId: true, buildDate: true })
  .strict();
export async function invokeBricksOperation(
  mode: "save" | "read" | "preview",
  value: unknown,
) {
  const parsed = (
    mode === "read" ? bricksReadSchema : bricksLogSchema
  ).safeParse(value);
  if (!parsed.success) throw new BricksLogError("INVALID_INPUT");
  if (mode === "preview")
    return {
      database: "not-saved",
      draft: true,
      mdx: bricksMdx(bricksLogSchema.parse(value)),
    };
  const policy = await authorizeBricksOwner();
  const pool = await productionPool(policy);
  if (mode === "read")
    return {
      database: "read-only",
      ...(await readBricksLog(pool, bricksReadSchema.parse(value))),
    };
  const input = bricksLogSchema.parse(value);
  const receipt = await saveBricksLog(
    pool,
    input,
    async () => {
      const current = await authorizeBricksOwner();
      if (current.envFile !== policy.envFile)
        throw new BricksLogError("OWNER_CONFIGURATION_CHANGED");
      return actor(current);
    },
    audit,
  );
  // Editing remains a distinct operation. A missing file cannot repeat a save.
  return {
    database: "saved",
    receipt,
    mdx: bricksMdx(input, receipt),
    mdxStatus: "ready-for-chronicle-placement",
  };
}

export function safeBricksError(error: unknown) {
  // Driver/provider messages may contain credentials or connection strings.
  return error instanceof BricksLogError
    ? {
        error: error.code,
        ...(error.currentBags ? { currentBags: error.currentBags } : {}),
      }
    : { error: "BRICKS_OPERATION_FAILED_READ_BEFORE_RETRY" };
}
