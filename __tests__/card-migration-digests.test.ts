import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

const digest = (body: string) =>
  createHash("sha256").update(body).digest("hex");
const metadata = (n: number) =>
  JSON.parse(
    readFileSync("db/operations/" + n + "_record_applied.json", "utf8"),
  );
test.each([114, 115, 116, 117, 118, 119, 120, 121, 122, 123])(
  "capture migration %i accepts only the reviewed LF and CRLF bodies",
  (n) => {
    const meta = metadata(n);
    const canonical = readFileSync(meta.canonicalPath, "utf8").replaceAll(
      "\r\n",
      "\n",
    );
    const body = canonical.split("$save$")[1];
    const expected = [digest(body), digest(body.replaceAll("\n", "\r\n"))];
    expect(digest(canonical)).toBe(meta.canonicalSha256);
    for (const text of [
      canonical,
      readFileSync(meta.assertionsPath, "utf8"),
      readFileSync(meta.ledgerPath, "utf8"),
    ]) {
      expect(text).toContain(metadata(n - 1).canonicalSha256);
      const list = text.match(
        /encode\(sha256\(convert_to\(prosrc,'UTF8'\)\),'hex'\) IN \(([^)]+)\)/,
      )?.[1];
      expect(list?.match(/[0-9a-f]{64}/g)).toEqual(expected);
    }
  },
);
