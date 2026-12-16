/** @jest-environment node */
import { spawnSync } from "node:child_process";

test("the safe Bricks operation fixtures and actual stdio adapter pass", () => {
  const result = spawnSync(
    process.execPath,
    ["--import", "tsx", "--test", "tests/bricks-logging.test.ts"],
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
}, 65000);
