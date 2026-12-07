/** @jest-environment node */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";

test("local smoke runs failing related sources and new tests before commit", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "smoke-local-"));
  const git = (...args: string[]) =>
    execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
  try {
    git("init", "-q");
    git("config", "user.name", "Fixture");
    git("config", "user.email", "fixture@example.test");
    fs.writeFileSync(
      path.join(root, "package.json"),
      '{"devDependencies":{"jest":"*"}}',
    );
    fs.writeFileSync(
      path.join(root, "jest.config.cjs"),
      'module.exports={testEnvironment:"node"};',
    );
    fs.writeFileSync(path.join(root, "source file.js"), "module.exports=1;");
    fs.writeFileSync(
      path.join(root, "source.test.js"),
      'test("source",()=>expect(require("./source file.js")).toBe(1));',
    );
    git("add", ".");
    git("commit", "-qm", "base");
    const base = git("rev-parse", "HEAD");
    const run = () =>
      spawnSync(
        process.execPath,
        [path.resolve("scripts/jest-related-smoke.mjs")],
        {
          cwd: root,
          env: {
            ...process.env,
            CI: "false",
            TEST_SMOKE_BASE_REF: base,
            PATH: `${path.resolve("node_modules/.bin")}${path.delimiter}${process.env.PATH}`,
          },
          encoding: "utf8",
        },
      );
    expect(run().status).toBe(0);
    fs.writeFileSync(path.join(root, "source file.js"), "module.exports=2;");
    expect(run().status).toBe(1);
    git("add", "source file.js");
    expect(run().status).toBe(1);
    fs.writeFileSync(path.join(root, "source file.js"), "module.exports=1;");
    git("add", "source file.js");
    fs.writeFileSync(
      path.join(root, "new failing.test.js"),
      'test("new",()=>expect(true).toBe(false));',
    );
    const result = run();
    expect(result.status).toBe(1);
    expect(result.stdout + result.stderr).toContain("new failing.test.js");
    git("add", ".");
    git("commit", "-qm", "committed failing test");
    expect(run().status).toBe(1);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}, 30000);
