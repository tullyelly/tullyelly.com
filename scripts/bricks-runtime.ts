/** Untrusted checkout adapter. It never reads credentials or write policy. */
import { spawn } from "node:child_process";
import {
  automationEnvelopeSchema,
  bricksLogSchema,
  bricksReadSchema,
  bricksRequestId,
  bricksMdx,
  BricksLogError,
  safeBricksError,
} from "../lib/bricks-logging";
export { bricksMdx, bricksReadSchema, safeBricksError };
export async function closeBricksRuntime() {
  /* one-shot protected runner owns connections */
}
export async function invokeProtectedRunner(
  value: unknown,
): Promise<Record<string, unknown>> {
  const request = automationEnvelopeSchema.parse(value);
  return new Promise((resolve, reject) => {
    const child = spawn(
      "/usr/bin/sudo",
      [
        "-n",
        "-u",
        "tullyelly-bricks",
        "--",
        "/usr/local/sbin/tullyelly-bricks",
      ],
      {
        env: { PATH: "/usr/bin:/bin", LANG: "C.UTF-8", NODE_ENV: "production" },
        stdio: ["pipe", "pipe", "pipe"],
        cwd: "/",
      },
    );
    let output = "",
      oversized = false;
    const timer = setTimeout(() => {
      child.kill("SIGTERM");
      reject(new BricksLogError("RUNNER_TIMEOUT_RECONCILE"));
    }, 45000);
    child.stdout.on("data", (chunk) => {
      output += chunk;
      if (Buffer.byteLength(output) > 32768) {
        oversized = true;
        child.kill("SIGTERM");
      }
    });
    // Discard privileged diagnostics. Never echo stderr, causes or spawn arguments.
    child.stderr.resume();
    child.on("error", () => {
      clearTimeout(timer);
      reject(new BricksLogError("PROTECTED_RUNNER_UNAVAILABLE"));
    });
    child.stdin.on("error", () => undefined);
    child.on("close", () => {
      clearTimeout(timer);
      if (oversized) {
        reject(new BricksLogError("INVALID_RUNNER_RESPONSE"));
        return;
      }
      try {
        const result: unknown = JSON.parse(output);
        if (!result || typeof result !== "object" || Array.isArray(result))
          throw new Error();
        resolve(result as Record<string, unknown>);
      } catch {
        reject(new BricksLogError("PROTECTED_RUNNER_UNAVAILABLE"));
      }
    });
    child.stdin.end(JSON.stringify(request) + "\n");
  });
}
export async function invokeBricksOperation(
  mode: "save" | "read" | "preview" | "ready" | "development-verify",
  value: unknown,
) {
  if (mode === "preview")
    return {
      database: "not-saved",
      draft: true,
      mdx: bricksMdx(bricksLogSchema.parse(value)),
    };
  if (
    (mode === "ready" || mode === "development-verify") &&
    (!value ||
      typeof value !== "object" ||
      Array.isArray(value) ||
      Object.keys(value).length)
  )
    throw new BricksLogError("INVALID_INPUT");
  if (mode === "ready")
    return invokeProtectedRunner({ version: 1, operation: "health.v1" });
  if (mode === "development-verify")
    return {
      proofs: await Promise.all([
        invokeProtectedRunner({
          version: 1,
          operation: "development.verify.v1",
        }),
        invokeProtectedRunner({
          version: 1,
          operation: "development.verify.v1",
        }),
      ]),
    };
  if (mode === "read")
    return invokeProtectedRunner({
      version: 1,
      operation: "bricks.read.v1",
      input: bricksReadSchema.parse(value),
    });
  const supplied = value as Record<string, unknown>;
  const { requestId: provided, ...fields } = supplied ?? {};
  const input = bricksLogSchema.parse(fields);
  const requestId = provided ?? bricksRequestId(input);
  const result = await invokeProtectedRunner({
    version: 1,
    operation: "bricks.save.v1",
    requestId,
    input,
  });
  if (result.database !== "saved")
    return {
      database: "unverified",
      ...result,
      draft: true,
      mdx: bricksMdx(input),
    };
  return {
    ...result,
    mdx: bricksMdx(input, result.receipt as Record<string, unknown>),
    mdxStatus: "ready-for-chronicle-placement",
  };
}
