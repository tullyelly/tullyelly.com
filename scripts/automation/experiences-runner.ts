/** Development candidate only. No implicit enrollment or activation. */
import { runProtected } from "./host";
import {
  experiencesEnvelope,
  executeExperiences,
} from "./experiences-development";
import { safeBricksError } from "../../lib/bricks-logging";
runProtected({
  domain: "experiences-dev",
  schema: experiencesEnvelope,
  execute: executeExperiences,
}).catch((error: unknown) => {
  const result = safeBricksError(error);
  if (error instanceof Error && result.error === "AUTOMATION_UNAVAILABLE") {
    if (
      [
        "GROUP_POLICY_MISMATCH",
        "OPERATION_DISABLED",
        "WRONG_TARGET",
        "GROUP_COMMIT_DENIED",
        "READBACK_MISMATCH",
        "RECONCILE",
      ].includes(error.message)
    )
      result.error = error.message;
    else if (
      "code" in error &&
      typeof error.code === "string" &&
      [
        "42501",
        "23505",
        "23503",
        "23514",
        "42702",
        "P0001",
        "55P03",
        "57014",
      ].includes(error.code)
    )
      result.error = "SQL_" + error.code;
  }
  console.log(JSON.stringify(result));
  process.exitCode = 1;
});
