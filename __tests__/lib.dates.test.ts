/** @jest-environment node */
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { fmtDate } from "@/lib/datetime";
import { asDateString, isTimestampKey } from "@/lib/dates";

describe("lib/dates.asDateString", () => {
  it("returns YYYY-MM-DD when given an ISO string", () => {
    expect(asDateString("2024-05-18T12:34:56Z")).toBe("2024-05-18");
  });

  it("returns null for falsy inputs", () => {
    expect(asDateString(null)).toBeNull();
    expect(asDateString(undefined)).toBeNull();
  });

  it("preserves SQL DATE values decoded at host-local midnight", () => {
    const value = new Date(2026, 11, 6);
    expect(asDateString(value)).toBe("2026-12-06");
    expect(fmtDate(asDateString(value))).toBe("Dec 06, 2026");
    expect(asDateString(new Date(2024, 1, 29))).toBe("2024-02-29");
  });

  it("leaves absent and invalid dates unavailable", () => {
    expect(asDateString(new Date("invalid"))).toBeNull();
    expect(asDateString("")).toBeNull();
    expect(asDateString({})).toBeNull();
  });

  it("preserves the authored calendar portion of timestamp strings", () => {
    expect(asDateString("2026-12-06T23:30:00-06:00")).toBe("2026-12-06");
  });

  it("returns null for unsupported input types", () => {
    expect(asDateString(123 as unknown as string)).toBeNull();
  });
});

describe("lib/dates.isTimestampKey", () => {
  it("detects timestamp-ish suffixes", () => {
    expect(isTimestampKey("created_at")).toBe(true);
    expect(isTimestampKey("last_update_time")).toBe(true);
    expect(isTimestampKey("release_date")).toBe(true);
  });

  it("ignores non-timestamp keys", () => {
    expect(isTimestampKey("title")).toBe(false);
    expect(isTimestampKey("timestamped")).toBe(false);
  });
});

test.each(["UTC", "America/Chicago", "Pacific/Kiritimati"])(
  "SQL DATE calendar values survive %s host serialization and Chicago display",
  (timezone) => {
    const moduleUrl = pathToFileURL(resolve("lib/dates.ts")).href;
    const source = `import { asDateString, formatDateOnly } from ${JSON.stringify(moduleUrl)};
const values = [[2026, 11, 6], [2026, 6, 6], [2026, 2, 8], [2026, 10, 1]];
console.log(JSON.stringify(values.map(parts => { const day = asDateString(new Date(...parts)); return [day, formatDateOnly(day)]; })));`;
    const output = execFileSync(
      process.execPath,
      ["--import", "tsx", "--input-type=module", "-e", source],
      {
        env: { ...process.env, TZ: timezone },
        encoding: "utf8",
      },
    );
    expect(JSON.parse(output)).toEqual([
      ["2026-12-06", "Dec 06, 2026"],
      ["2026-07-06", "Jul 06, 2026"],
      ["2026-03-08", "Mar 08, 2026"],
      ["2026-11-01", "Nov 01, 2026"],
    ]);
  },
);
