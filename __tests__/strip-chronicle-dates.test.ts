/** @jest-environment node */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
test("date check remains byte-preserving on repeated checks and previews", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "strip-dates-"));
  try {
    const file = path.join(root, "content/chronicles/fixture.mdx");
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const original =
      '---\r\ntitle: "Fixture"\r\ndate: "2026-12-06T14:30:00Z"\r\n---\r\nAuthored text.\r\n';
    fs.writeFileSync(file, original);
    const run = (...args: string[]) =>
      spawnSync(
        process.execPath,
        [path.resolve("scripts/strip-chronicle-dates.mjs"), ...args],
        { cwd: root, encoding: "utf8" },
      );
    for (const args of [
      ["--check"],
      ["--check"],
      ["--check", "--dry-run"],
      ["--dry-run"],
    ]) {
      const result = run(...args);
      expect(result.status).toBe(args.includes("--check") ? 1 : 0);
      expect(result.stdout).toContain("Would update:");
      expect(result.stdout).toContain("content/chronicles/fixture.mdx");
      expect(fs.readFileSync(file, "utf8")).toBe(original);
    }
    expect(run().status).toBe(0);
    expect(fs.readFileSync(file, "utf8")).toContain('date: "2026-12-06"');
    expect(run("--check").status).toBe(0);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
