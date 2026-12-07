/** @jest-environment node */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";

test("format check covers committed, staged, unstaged, untracked and renamed local paths read-only", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "format-local-"));
  const git = (...args: string[]) =>
    execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
  try {
    git("init", "-q");
    git("config", "user.email", "fixture@example.test");
    git("config", "user.name", "Fixture");
    for (const name of [
      "staged.ts",
      "unstaged.md",
      "renamed old.ts",
      "deleted.ts",
    ])
      fs.writeFileSync(path.join(root, name), "\n");
    fs.writeFileSync(path.join(root, ".gitignore"), "ignored.ts\n");
    git("add", ".");
    git("commit", "-qm", "base");
    const base = git("rev-parse", "HEAD");
    const run = () =>
      spawnSync(
        process.execPath,
        [path.resolve("scripts/check-formatting.mjs")],
        {
          cwd: root,
          env: {
            ...process.env,
            CI: "false",
            FORMAT_CHECK_BASE: base,
            PATH: `${path.resolve("node_modules/.bin")}${path.delimiter}${process.env.PATH}`,
          },
          encoding: "utf8",
        },
      );
    fs.writeFileSync(path.join(root, "staged.ts"), "const staged=1");
    git("add", "staged.ts");
    fs.writeFileSync(path.join(root, "unstaged.md"), "#   bad");
    fs.writeFileSync(path.join(root, "new post.mdx"), "#   new");
    fs.writeFileSync(path.join(root, "ignored.ts"), "const ignored=1");
    git("mv", "renamed old.ts", "renamed new.ts");
    fs.writeFileSync(path.join(root, "renamed new.ts"), "const renamed=1");
    fs.unlinkSync(path.join(root, "deleted.ts"));
    let result = run();
    expect(result.status).toBe(1);
    for (const name of [
      "staged.ts",
      "unstaged.md",
      "new post.mdx",
      "renamed new.ts",
    ])
      expect(result.stdout + result.stderr).toContain(name);
    expect(result.stdout + result.stderr).not.toContain("ignored.ts");
    expect(fs.readFileSync(path.join(root, "staged.ts"), "utf8")).toBe(
      "const staged=1",
    );
    git("add", ".");
    git("commit", "-qm", "committed changes");
    fs.writeFileSync(path.join(root, "later.ts"), "const later=1");
    result = run();
    expect(result.status).toBe(1);
    expect(result.stdout + result.stderr).toContain("staged.ts");
    expect(result.stdout + result.stderr).toContain("later.ts");
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
