/** @jest-environment node */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

test.each(["dojo", "public", "missing", "query-error"])(
  "sanity catalog fixture: %s",
  (mode) => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "sanity-script-"));
    try {
      const { buildSync } = require(
        require.resolve("esbuild", { paths: [require.resolve("tsx")] }),
      ) as typeof import("esbuild");
      const outfile = path.join(root, "sanity.mjs");
      buildSync({
        entryPoints: [path.resolve("scripts/db_sanity.mjs")],
        outfile,
        bundle: true,
        platform: "node",
        format: "esm",
        plugins: undefined,
        external: ["@neondatabase/serverless"],
      });
      const moduleDir = path.join(
        root,
        "node_modules/@neondatabase/serverless",
      );
      fs.mkdirSync(moduleDir, { recursive: true });
      fs.writeFileSync(
        path.join(moduleDir, "index.js"),
        `exports.neon=()=>async(strings,relation)=>{if(relation!=="dojo.homie_tcdb_ranking_rt")throw Error("Wrong relation");${mode === "query-error" ? 'throw Error("fixture error");' : `return [{r:${mode === "dojo" ? "relation" : "null"}}];`}};`,
      );
      const result = spawnSync(process.execPath, [outfile], {
        cwd: root,
        env: {
          ...process.env,
          DATABASE_URL: "postgresql://fixture:dummy@localhost/fixture",
        },
        encoding: "utf8",
      });
      expect(result.status).toBe(
        mode === "dojo" ? 0 : mode === "query-error" ? 3 : 2,
      );
      expect(result.stdout + result.stderr).toContain(
        mode === "query-error"
          ? "Sanity check failed"
          : "dojo.homie_tcdb_ranking_rt",
      );
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  },
);
