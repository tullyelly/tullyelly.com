import { TLSSocket } from "node:tls";
import { createHash } from "node:crypto";
import type { ClientConfig } from "pg";
import { z } from "zod";
import { BricksLogError } from "../../lib/bricks-logging";
const sha = (value: string) => createHash("sha256").update(value).digest("hex");
const credentialSchema = z
  .object({
    host: z.string(),
    port: z.literal(5432),
    database: z.literal("tullyelly_db"),
    user: z.enum([
      "bricks_runtime_dev",
      "bricks_runtime_prod",
      "cardattack_runtime_dev",
      "cardattack_runtime_prod",
    ]),
    password: z.string().min(16),
  })
  .strict();
export function strictConnection(
  secret: unknown,
  environment: "development" | "production",
  pins: string[],
  domain: "bricks" | "cardattack" = "bricks",
): ClientConfig & { enableChannelBinding: true } {
  const c = credentialSchema.parse(secret);
  if (
    c.user !==
      (environment === "production"
        ? `${domain}_runtime_prod`
        : `${domain}_runtime_dev`) ||
    !pins.includes(sha(c.host)) ||
    !c.host.endsWith(".neon.tech")
  )
    throw new BricksLogError("WRONG_TARGET");
  return verifiedConnection(c, "tullyelly:bricks:v1");
}
export function experiencesDevelopmentConnection(
  secret: unknown,
  pins: string[],
) {
  const c = credentialSchema
    .extend({ user: z.literal("experiences_runtime_dev") })
    .parse(secret);
  if (!pins.includes(sha(c.host)) || !c.host.endsWith(".neon.tech"))
    throw new BricksLogError("WRONG_TARGET");
  return verifiedConnection(c, "tullyelly:experiences-dev:v1");
}
function verifiedConnection(
  c: Omit<z.infer<typeof credentialSchema>, "user"> & { user: string },
  application_name: string,
): ClientConfig & { enableChannelBinding: true } {
  // Never pass a URL or environment options into pg: SSL URL keys can replace ssl.
  return {
    host: c.host,
    port: c.port,
    database: c.database,
    user: c.user,
    password: c.password,
    ssl: {
      rejectUnauthorized: true,
      servername: c.host,
      minVersion: "TLSv1.2",
    },
    connectionTimeoutMillis: 5000,
    statement_timeout: 10000,
    query_timeout: 12000,
    application_name,
    enableChannelBinding: true,
  };
}

/** Same fail-closed policy comparison used by the installed runner and fixtures. */
export function assertReviewedPolicies(
  observed: { native: unknown; dependencies: unknown },
  expected: { native: string; dependencies: string },
) {
  for (const key of ["native", "dependencies"] as const) {
    if (
      typeof expected[key] !== "string" ||
      !/^[a-f0-9]{64}$/.test(expected[key]) ||
      observed[key] !== expected[key]
    )
      throw new BricksLogError(
        key === "native"
          ? "DATABASE_NATIVE_POLICY_DRIFT"
          : "DATABASE_DEPENDENCY_POLICY_DRIFT",
      );
  }
}

/** Authorization must never become a planner-cached immutable/stable result. */
export function assertRoutineExecutionPolicy(actual: Record<string, unknown>) {
  if (
    actual.language !== "plpgsql" ||
    actual.volatility !== "v" ||
    actual.parallel !== "u" ||
    actual.leakproof !== false ||
    actual.kind !== "f"
  )
    throw new BricksLogError("DATABASE_CODE_DRIFT");
}

export function requireGroupTls(socket: unknown) {
  if (
    !(socket instanceof TLSSocket) ||
    socket.encrypted !== true ||
    socket.authorized !== true
  )
    throw new BricksLogError("WRONG_TARGET");
}
