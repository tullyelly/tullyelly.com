import {
  invokeBricksOperation,
  operationDigest,
  safeBricksError,
  closeBricksRuntime,
} from "./bricks-runtime";

async function main() {
  const [mode, ...rest] = process.argv.slice(2);
  if (rest.length || !["save", "read", "preview", "digest"].includes(mode))
    throw new Error("INVALID_COMMAND");
  if (mode === "digest") {
    console.log(JSON.stringify({ operationDigest: await operationDigest() }));
    return;
  }
  let raw = "";
  for await (const chunk of process.stdin) {
    raw += chunk;
    if (Buffer.byteLength(raw) > 16384) throw new Error("INPUT_TOO_LARGE");
  }
  console.log(
    JSON.stringify(
      await invokeBricksOperation(
        mode as "save" | "read" | "preview",
        JSON.parse(raw),
      ),
    ),
  );
}
main()
  .catch((error: unknown) => {
    console.log(JSON.stringify(safeBricksError(error)));
    process.exitCode = 1;
  })
  .finally(() => {
    // This single-call adapter owns the process; the MCP adapter keeps its pool.
    return closeBricksRuntime();
  });
