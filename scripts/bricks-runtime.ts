/** Untrusted checkout adapter. It never reads credentials or write policy. */
import { invokeTypedRunner } from "./automation/transport";
import {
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
export const invokeProtectedRunner = (value: unknown) =>
  invokeTypedRunner("bricks", value);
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
