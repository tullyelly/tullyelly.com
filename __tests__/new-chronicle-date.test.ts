/** @jest-environment node */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

test.each([
  ["2026-12-07T02:00:00Z", "2026-12-06"],
  ["2026-07-07T02:00:00Z", "2026-07-06"],
])("generator and shortcuts agree at %s on UTC hosts", async (instant, day) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "chronicle-date-"));
  try {
    fs.mkdirSync(path.join(root, "content/chronicles"), { recursive: true });
    fs.writeFileSync(
      path.join(root, "clock.cjs"),
      `const OriginalDate = Date; global.Date = class extends OriginalDate { constructor(...args) { super(...(args.length ? args : [${JSON.stringify(instant)}])); } };`,
    );
    const result = spawnSync(
      process.execPath,
      [
        "--require",
        path.join(root, "clock.cjs"),
        path.resolve("scripts/new-chronicle.mjs"),
        "Date Test",
      ],
      { cwd: root, env: { ...process.env, TZ: "UTC" }, encoding: "utf8" },
    );
    expect(result.status).toBe(0);
    const source = fs.readFileSync(
      path.join(root, "content/chronicles/date-test.mdx"),
      "utf8",
    );
    expect(source).toContain(`date: "${day}"`);
    expect(source).toContain("Day 1,");
    const lookup = spawnSync(
      process.execPath,
      [
        "--input-type=module",
        "-e",
        `import { requestDate, selectChronicle } from ${JSON.stringify(path.resolve("scripts/generate-snapshots.mjs"))}; const day = requestDate(undefined, new Date(${JSON.stringify(instant)})); console.log(JSON.stringify({day, explicit: requestDate("2026-01-01"), text: (await selectChronicle("content/chronicles", day)).text}));`,
      ],
      { cwd: root, encoding: "utf8" },
    );
    expect(lookup.status).toBe(0);
    expect(JSON.parse(lookup.stdout)).toEqual({
      day,
      explicit: "2026-01-01",
      text: source,
    });
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
