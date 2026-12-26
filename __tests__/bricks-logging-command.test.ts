/** @jest-environment node */
import { spawnSync } from "node:child_process";

test.each(["bricks-logging", "cardattack-memberships"])(
  "safe protected %s fixtures and typed adapters pass",
  (fixture) => {
    const result = spawnSync(
      process.execPath,
      ["--import", "tsx", "--test", `tests/${fixture}.test.ts`],
      {
        cwd: process.cwd(),
        encoding: "utf8",
        timeout: 60000,
        env: { ...process.env, NODE_ENV: "test", SKIP_DB: "true" },
      },
    );
    expect(result.error).toBeUndefined();
    expect({
      status: result.status,
      stdout: result.stdout,
      stderr: result.stderr,
    }).toEqual({
      status: 0,
      stdout: expect.stringContaining("# fail 0"),
      stderr: "",
    });
  },
  65000,
);
