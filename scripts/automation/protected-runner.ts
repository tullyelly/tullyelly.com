/** Fixed Bricks entry point; the installed approved artifact is not replaced by source edits. */
import {
  automationEnvelopeSchema,
  safeBricksError,
} from "../../lib/bricks-logging";
import { executeProtected } from "./engine";
import { runProtected } from "./host";
runProtected({
  domain: "bricks",
  schema: automationEnvelopeSchema,
  execute: executeProtected,
}).catch((error: unknown) => {
  console.log(JSON.stringify(safeBricksError(error)));
  process.exitCode = 1;
});
