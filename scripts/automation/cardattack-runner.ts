/** Fixed entry point; a separate OS identity, secret, manifest and database delegation. */
import { cardattackEnvelopeSchema } from "../../lib/cardattack-memberships";
import { safeBricksError } from "../../lib/bricks-logging";
import { executeCardattack } from "./cardattack-engine";
import { runProtected } from "./host";
runProtected({
  domain: "cardattack",
  schema: cardattackEnvelopeSchema,
  execute: executeCardattack,
}).catch((error: unknown) => {
  console.log(JSON.stringify(safeBricksError(error)));
  process.exitCode = 1;
});
