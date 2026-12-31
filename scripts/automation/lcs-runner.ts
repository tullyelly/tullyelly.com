/** Development candidate only. No installer, credentials or activation. */
import { runProtected } from "./host";
import { lcsEnvelope, executeLcsDevelopment } from "./lcs-development";
import { safeBricksError } from "../../lib/bricks-logging";
runProtected({
  domain: "lcs-dev",
  schema: lcsEnvelope,
  execute: executeLcsDevelopment,
}).catch((error: unknown) => {
  console.log(JSON.stringify(safeBricksError(error)));
  process.exitCode = 1;
});
