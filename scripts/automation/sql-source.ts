/** Approved routine source variants for Unix checkout / Windows DataGrip transfer.
 * Only whole-body LF or CRLF encodings are accepted; no whitespace/code stripping.
 * Existing unrelated trigger policies retain their single exact byte hash.
 */
import { createHash } from "node:crypto";
export function sqlRoutineBodyHashes(body: string): [string, string] {
  const lf = body.replace(/\r\n/g, "\n");
  const hash = (value: string) =>
    createHash("sha256").update(value).digest("hex");
  return [hash(lf), hash(lf.replace(/\n/g, "\r\n"))];
}
