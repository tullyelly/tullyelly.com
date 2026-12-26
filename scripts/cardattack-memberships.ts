import { readOperationInput } from "./automation/cli-input";
/** Checkout adapter only; credentials and mutable enrollment stay in the protected host. */
import { pathToFileURL } from "node:url";
import {
  membershipBatchSchema,
  membershipRequestId,
} from "../lib/cardattack-memberships";
import { safeBricksError } from "../lib/bricks-logging";
import { invokeTypedRunner } from "./automation/transport";
export async function invokeMembershipOperation(mode: string, value: unknown) {
  if (mode === "ready" || mode === "development-verify") {
    if (
      !value ||
      typeof value !== "object" ||
      Array.isArray(value) ||
      Object.keys(value).length
    )
      throw new Error("Invalid input");
    const request = {
      version: 1,
      operation: mode === "ready" ? "health.v1" : "development.verify.v1",
    };
    if (mode === "ready") return invokeTypedRunner("cardattack", request);
    return {
      proofs: await Promise.all([
        invokeTypedRunner("cardattack", request),
        invokeTypedRunner("cardattack", request),
      ]),
    };
  }
  if (mode === "read")
    return invokeTypedRunner("cardattack", {
      version: 1,
      operation: "cardattack.memberships.read.v1",
      input: value,
    });
  if (
    mode !== "save" ||
    !value ||
    typeof value !== "object" ||
    Array.isArray(value)
  )
    throw new Error("Invalid operation");
  const { requestId, ...fields } = value as Record<string, unknown>;
  const input = membershipBatchSchema.parse(fields);
  return invokeTypedRunner("cardattack", {
    version: 1,
    operation: "cardattack.memberships.add.v1",
    requestId: requestId ?? membershipRequestId(input),
    input,
  });
}
async function main() {
  const [mode, ...rest] = process.argv.slice(2);
  if (
    rest.length ||
    !["save", "read", "ready", "development-verify"].includes(mode)
  )
    throw new Error("Unexpected operation or arguments");
  const value = await readOperationInput(mode, 131072);
  console.log(JSON.stringify(await invokeMembershipOperation(mode, value)));
}
// Importing this module for safe mocks never invokes a protected operation.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  main().catch((error: unknown) => {
    console.log(JSON.stringify(safeBricksError(error)));
    process.exitCode = 1;
  });
