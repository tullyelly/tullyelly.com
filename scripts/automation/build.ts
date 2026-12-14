/** Offline bundle preparation only. No secret, database connection or installation. */
import { sqlRoutineBodyHashes } from "./sql-source";
import { build } from "esbuild";
import { readFile, writeFile, mkdir, copyFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
const sha = (b: string | Buffer) =>
  createHash("sha256").update(b).digest("hex");
async function main() {
  const output = ".cache/bricks-artifact";
  await mkdir(output, { recursive: true });
  await build({
    entryPoints: ["scripts/automation/protected-runner.ts"],
    outfile: `${output}/runner.cjs`,
    bundle: true,
    platform: "node",
    format: "cjs",
    target: "node22",
    external: ["pg-native"],
    metafile: true,
  }).then((r) =>
    writeFile(
      `${output}/dependencies.json`,
      JSON.stringify(r.metafile, null, 2),
    ),
  );
  const sql = (
    await Promise.all(
      [
        "db/migrations/105_bricks_automation_boundary.sql",
        "db/migrations/106_bricks_application_policy.sql",
      ].map((path) => readFile(path, "utf8")),
    )
  ).join("\n");
  const oids: Record<string, number> = {
    text: 25,
    name: 19,
    boolean: 16,
    jsonb: 3802,
    uuid: 2950,
    date: 1082,
    "text[]": 1009,
  };
  const definitions = [
    ...sql.matchAll(
      /CREATE (?:OR REPLACE )?FUNCTION (automation_api|automation_private)\.(\w+)\(([^)]*)\) RETURNS ([\w\[\]]+)\s+LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS \$(\w+)\$([\s\S]*?)\$\5\$;/g,
    ),
  ].map((m) => ({
    schema: m[1],
    name: m[2],
    bodySha: sqlRoutineBodyHashes(m[6])[0],
    bodyCrlfSha: sqlRoutineBodyHashes(m[6])[1],
    args: m[3].trim()
      ? m[3]
          .split(",")
          .map((p) => oids[p.trim().split(/\s+/)[1]])
          .join(" ")
      : "",
    returns: oids[m[4]],
    owner: "bricks_routine_owner",
    definer: true,
    config: ["search_path=pg_catalog, pg_temp"],
  }));
  const functions = [
    ...new Map(
      definitions.map((definition) => [
        `${definition.schema}.${definition.name}`,
        definition,
      ]),
    ).values(),
  ];
  if (functions.length !== 7) throw new Error("Expected reviewed function set");
  const pins = JSON.parse(
    await readFile("deployment/bricks/host-pins.json", "utf8"),
  );
  const trigger = JSON.parse(
    await readFile("deployment/bricks/trigger-policy.json", "utf8"),
  );
  functions.push(trigger);
  await copyFile(process.execPath, `${output}/node`);
  await copyFile("deployment/bricks/launcher.sh", `${output}/launcher.sh`);
  await copyFile("deployment/bricks/guard.py", `${output}/guard.py`);
  await copyFile("deployment/bricks/install.py", `${output}/install.py`);
  await copyFile("package-lock.json", `${output}/package-lock.json`);
  const manifest = {
    version: 1,
    sourceDirty:
      execFileSync("git", ["diff", "HEAD", "--name-only"], {
        encoding: "utf8",
      }).trim().length > 0 ||
      Object.keys(
        JSON.parse(await readFile(`${output}/dependencies.json`, "utf8"))
          .inputs,
      ).some(
        (path) =>
          !path.startsWith("node_modules/") &&
          (() => {
            try {
              execFileSync("git", ["ls-files", "--error-unmatch", path], {
                stdio: "ignore",
              });
              return false;
            } catch {
              return true;
            }
          })(),
      ),
    sourceCommit: execFileSync("git", ["rev-parse", "HEAD"], {
      encoding: "utf8",
    }).trim(),
    nodeSha: sha(await readFile(`${output}/node`)),
    runnerSha: sha(await readFile(`${output}/runner.cjs`)),
    launcherSha: sha(await readFile(`${output}/launcher.sh`)),
    lockSha: sha(await readFile("package-lock.json")),
    functions,
    guardSha: sha(await readFile(`${output}/guard.py`)),
    hostPins: pins,
    definerPins: JSON.parse(
      await readFile("deployment/bricks/definer-pins.json", "utf8"),
    ),
    nativePins: JSON.parse(
      await readFile("deployment/bricks/native-pins.json", "utf8"),
    ),
  };
  await writeFile(
    `${output}/manifest.json`,
    JSON.stringify(manifest, null, 2) + "\n",
  );
  const manifestSha = sha(await readFile(`${output}/manifest.json`));
  await writeFile(
    `${output}/review.json`,
    JSON.stringify(
      {
        manifestSha,
        installerSha: sha(await readFile(`${output}/install.py`)),
        files: manifest,
      },
      null,
      2,
    ) + "\n",
  );
  console.log(
    JSON.stringify({ output, manifestSha, installed: false, enabled: false }),
  );
}
main().catch(() => {
  console.error("Artifact preparation failed; no installation attempted.");
  process.exitCode = 1;
});
