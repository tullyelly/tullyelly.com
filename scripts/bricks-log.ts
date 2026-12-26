import { readOperationInput } from "./automation/cli-input";
import { invokeBricksOperation, safeBricksError } from "./bricks-runtime";
async function main() {
  const [mode, ...rest] = process.argv.slice(2);
  if (
    rest.length ||
    !["save", "read", "preview", "ready", "development-verify"].includes(mode)
  )
    throw new Error();
  const value = await readOperationInput(mode, 16384);
  console.log(
    JSON.stringify(
      await invokeBricksOperation(
        mode as "save" | "read" | "preview" | "ready" | "development-verify",
        value,
      ),
    ),
  );
}
main().catch((error: unknown) => {
  console.log(JSON.stringify(safeBricksError(error)));
  process.exitCode = 1;
});
