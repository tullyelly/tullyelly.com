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
  console.log(JSON.stringify(safeBricksError(error)));
  process.exitCode = 1;
});
