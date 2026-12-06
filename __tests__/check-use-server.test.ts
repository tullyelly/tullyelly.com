/** @jest-environment node */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
test("server check inspects tracked TS/TSX with nested and spaced paths", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "use-server-"));
  try {
    execFileSync("git", ["init", "-q"], { cwd: root });
    const run = () =>
      spawnSync("bash", [path.resolve("scripts/check-use-server.sh")], {
        cwd: root,
        encoding: "utf8",
      });
    expect(run().status).toBe(0);
    const put = (name: string, text: string) => {
      fs.mkdirSync(path.dirname(path.join(root, name)), { recursive: true });
      fs.writeFileSync(path.join(root, name), text);
      execFileSync("git", ["add", name], { cwd: root });
    };
    put("app/ordinary.ts", 'export const value = "use server";');
    put(
      "app/valid.ts",
      '"use server"; export async function act() {} export const arrow = async () => {};',
    );
    expect(run().status).toBe(0);
    for (const file of [
      "app/nested/actions.ts",
      "app/spaced folder/view.tsx",
    ]) {
      put(file, '"use server"; export const invalid = 1;');
      const result = run();
      expect(result.status).toBe(1);
      expect(result.stderr).toContain(file);
      fs.unlinkSync(path.join(root, file));
    }
    expect(run().status).toBe(0);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
