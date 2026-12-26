import { BricksLogError } from "../../lib/bricks-logging";
interface Input extends AsyncIterable<Buffer | string> {
  isTTY?: boolean;
}
/** No-input terminal operations must not wait for EOF. Preserve UTF-8 across chunks. */
export async function readOperationInput(
  mode: string,
  limit: number,
  input: Input = process.stdin,
): Promise<unknown> {
  if (input.isTTY && (mode === "ready" || mode === "development-verify"))
    return {};
  const chunks: Buffer[] = [];
  let bytes = 0;
  for await (const chunk of input) {
    const buffer = typeof chunk === "string" ? Buffer.from(chunk) : chunk;
    bytes += buffer.length;
    if (bytes > limit) throw new BricksLogError("INVALID_INPUT");
    chunks.push(buffer);
  }
  const raw = Buffer.concat(chunks).toString("utf8");
  return raw.trim() ? JSON.parse(raw) : {};
}
