/** @jest-environment node */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";

test("page creation preserves later edits and allows only one concurrent creator", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "new-page-"));
  const script = path.resolve("scripts/new-page.mjs");
  const run = () =>
    spawnSync(process.execPath, [script, "record-room", "Record Room"], {
      cwd: root,
      encoding: "utf8",
    });
  try {
    expect(run().status).toBe(0);
    const file = path.join(root, "app/record-room/page.mdx");
    expect(fs.readFileSync(file, "utf8")).toContain('title: "Record Room"');
    fs.writeFileSync(file, "unpublished edits\n");
    const repeated = run();
    expect(repeated.status).toBe(1);
    expect(repeated.stderr).toContain(
      "Page already exists: app/record-room/page.mdx",
    );
    expect(repeated.stdout).not.toContain("Created");
    expect(fs.readFileSync(file, "utf8")).toBe("unpublished edits\n");
    const compete = () =>
      new Promise<number | null>((resolve, reject) => {
        const child = spawn(
          process.execPath,
          [script, "new-room", "New Room"],
          { cwd: root, stdio: "ignore" },
        );
        child.on("error", reject);
        child.on("close", resolve);
      });
    expect((await Promise.all([compete(), compete()])).sort()).toEqual([0, 1]);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
