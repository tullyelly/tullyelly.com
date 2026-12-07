/** @jest-environment node */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

test.each(["shell", "fallback", "missing", "failure"])(
  "db ping selection fixture: %s",
  async (mode) => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "db-ping-"));
    try {
      const { build } = require(
        require.resolve("esbuild", { paths: [require.resolve("tsx")] }),
      ) as typeof import("esbuild");
      const outfile = path.join(root, "ping.cjs");
      await build({
        entryPoints: [path.resolve("scripts/db-ping.ts")],
        outfile,
        bundle: true,
        platform: "node",
        format: "cjs",
        plugins: [
          {
            name: "mock-pool",
            setup(builder) {
              builder.onResolve({ filter: /db\/pool$/ }, () => ({
                path: "pool",
                namespace: "fixture",
              }));
              builder.onLoad({ filter: /.*/, namespace: "fixture" }, () => ({
                contents: `export function getPool(){return {async query(sql){if(sql!=="SELECT 1")throw Error("Unexpected query"); if(process.env.DATABASE_URL!==process.env.FIXTURE_EXPECTED_URL)throw Error("Wrong URL"); if(process.env.FIXTURE_FAIL)throw Error(process.env.DATABASE_URL); return {rows:[{ok:1}]};},async end(){console.log("fixture pool closed");}}}`,
              }));
            },
          },
        ],
      });
      const shell = "postgresql://shell:dummy@localhost/shell";
      const fallback = "postgresql://fallback:dummy@localhost/fallback";
      if (mode !== "missing")
        fs.writeFileSync(
          path.join(root, ".env.local"),
          `DATABASE_URL=${fallback}\n`,
        );
      const env = {
        ...process.env,
        FIXTURE_EXPECTED_URL: mode === "shell" ? shell : fallback,
      } as NodeJS.ProcessEnv;
      delete env.DATABASE_URL;
      if (mode === "shell") env.DATABASE_URL = shell;
      if (mode === "failure") env.FIXTURE_FAIL = "1";
      const result = spawnSync(process.execPath, [outfile], {
        cwd: root,
        env,
        encoding: "utf8",
      });
      expect(result.status).toBe(
        mode === "missing" || mode === "failure" ? 1 : 0,
      );
      const output = result.stdout + result.stderr;
      expect(output).not.toContain(shell);
      expect(output).not.toContain(fallback);
      expect(output).not.toContain("dummy");
      if (mode === "missing")
        expect(output).toContain("DATABASE_URL is not set");
      else expect(output).toContain("fixture pool closed");
      if (mode === "shell" || mode === "fallback")
        expect(output).toContain("DB response:");
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  },
);
