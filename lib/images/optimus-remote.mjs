import { createHash } from "node:crypto";
import { z } from "zod";

// Decoded logical paths and object keys only. Never interpret input as a URL.
const key = z
  .string()
  .regex(/^images\/optimus\/(?:[a-zA-Z0-9_. -]+\/)*[a-zA-Z0-9_. -]+\.webp$/i)
  .refine(
    (value) =>
      value.startsWith("images/optimus/") &&
      value
        .split("/")
        .every((part) => part.trim() === part && part !== "." && part !== ".."),
  );
const record = z
  .object({
    src: z
      .string()
      .refine(
        (value) =>
          value.startsWith("/") && key.safeParse(value.slice(1)).success,
      ),
    key,
    width: z.number().int().positive(),
    height: z.number().int().positive(),
    bytes: z
      .number()
      .int()
      .positive()
      .max(64 * 1024 * 1024),
    sha256: z.string().regex(/^[a-f0-9]{64}$/),
  })
  .strict();

/** @param {unknown} input */
export function remoteImages(input) {
  const rows = z.array(record).parse(input);
  if (
    new Set(rows.map((row) => row.src)).size !== rows.length ||
    new Set(rows.map((row) => row.key)).size !== rows.length
  )
    throw new Error("Duplicate Optimus logical path or object key");
  return new Map(rows.map((row) => [row.src, row]));
}

/** @param {import("zod").infer<typeof record>} row @param {Uint8Array} bytes */
export function matchBytes(row, bytes) {
  if (
    bytes.length !== row.bytes ||
    createHash("sha256").update(bytes).digest("hex") !== row.sha256
  )
    throw new Error(`Optimus bytes differ: ${row.src}`);
}

/** @param {import("zod").infer<typeof record>} row */
export async function fetchImage(row, fetcher = fetch) {
  const url =
    "https://media.tullyelly.com/" +
    key.parse(row.key).split("/").map(encodeURIComponent).join("/");
  const response = await fetcher(url, {
    redirect: "error",
    credentials: "omit",
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  if (
    response.status !== 200 ||
    response.redirected ||
    !response.body ||
    response.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !==
      "image/webp"
  )
    throw new Error(`Invalid Optimus response: ${row.src}`);
  const bytes = new Uint8Array(row.bytes);
  let offset = 0;
  const reader = response.body.getReader();
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    if (offset + value.length > bytes.length) {
      await reader.cancel();
      throw new Error(`Oversize Optimus response: ${row.src}`);
    }
    bytes.set(value, offset);
    offset += value.length;
  }
  matchBytes(row, bytes.subarray(0, offset));
  return bytes;
}
