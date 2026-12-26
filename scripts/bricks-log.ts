import { invokeBricksOperation, safeBricksError } from "./bricks-runtime";
async function main() {
  const [mode, ...rest] = process.argv.slice(2);
  if (
    rest.length ||
    !["save", "read", "preview", "ready", "development-verify"].includes(mode)
  )
    throw new Error();
  let raw = "";
  for await (const chunk of process.stdin) {
    raw += chunk;
    if (Buffer.byteLength(raw) > 16384) throw new Error();
  }
  console.log(
    JSON.stringify(
      await invokeBricksOperation(
        mode as "save" | "read" | "preview" | "ready" | "development-verify",
        raw.trim() ? JSON.parse(raw) : {},
      ),
    ),
  );
}
main().catch((error: unknown) => {
  console.log(JSON.stringify(safeBricksError(error)));
  process.exitCode = 1;
});
