/** Offline bundle preparation only. No secret, database connection or installation. */
import { routinePolicies } from "./sql-source";
import { build } from "esbuild";
import { readFile, writeFile, mkdir, copyFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { realpathSync } from "node:fs";
import { relative, isAbsolute } from "node:path";
const sha = (b: string | Buffer) =>
  createHash("sha256").update(b).digest("hex");
async function main() {
  const args = process.argv.slice(2);
  const domain =
    args.length === 0
      ? "bricks"
      : args.length === 2 && args[0] === "--domain" && args[1] === "cardattack"
        ? "cardattack"
        : null;
  if (!domain)
    throw new Error(
      "Only the fixed Bricks/CardAttack build profiles are supported",
    );
  const modulesRoot = realpathSync("node_modules");
  const dependency = (path: string) => {
    try {
      const r = relative(modulesRoot, realpathSync(path));
      return !r.startsWith("..") && !isAbsolute(r);
    } catch {
      return false;
    }
  };
  const output = `.cache/${domain}-artifact`;
  await mkdir(output, { recursive: true });
  await build({
    entryPoints: [
      domain === "bricks"
        ? "scripts/automation/protected-runner.ts"
        : "scripts/automation/cardattack-runner.ts",
    ],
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
  const sqlPaths =
    domain === "bricks"
      ? [
          "db/migrations/105_bricks_automation_boundary.sql",
          "db/migrations/106_bricks_application_policy.sql",
        ]
      : ["db/migrations/109_cardattack_membership_boundary.sql"];
  const sql = (
    await Promise.all(sqlPaths.map((path) => readFile(path, "utf8")))
  ).join("\n");
  const functions = routinePolicies(sql, domain);
  if (functions.length !== (domain === "bricks" ? 7 : 8))
    throw new Error("Unexpected reviewed function surface");
  const pins = JSON.parse(
    await readFile("deployment/bricks/host-pins.json", "utf8"),
  );
  const trigger = JSON.parse(
    await readFile("deployment/bricks/trigger-policy.json", "utf8"),
  );
  functions.push(trigger);
  await copyFile(process.execPath, `${output}/node`);
  const launcher = (
    await readFile("deployment/bricks/launcher.sh", "utf8")
  ).replaceAll("bricks", domain);
  await writeFile(`${output}/launcher.sh`, launcher);
  let guard = await readFile("deployment/bricks/guard.py", "utf8");
  if (domain === "cardattack")
    guard = guard
      .replaceAll(
        "/etc/tullyelly-automation/bricks-secret.json",
        "/etc/tullyelly-cardattack/secret.json",
      )
      .replaceAll(
        "/etc/tullyelly-automation/bricks.json",
        "/etc/tullyelly-cardattack/policy.json",
      )
      .replaceAll("/etc/tullyelly-automation", "/etc/tullyelly-cardattack")
      .replaceAll(
        "/var/log/tullyelly-automation/bricks.jsonl",
        "/var/log/tullyelly-cardattack/attempts.jsonl",
      )
      .replaceAll(
        "/var/log/tullyelly-automation",
        "/var/log/tullyelly-cardattack",
      );
  await writeFile(`${output}/guard.py`, guard);
  await copyFile("deployment/bricks/install.py", `${output}/install.py`);
  await copyFile("package-lock.json", `${output}/package-lock.json`);
  const manifest = {
    version: 1,
    domain,
    sourceDirty:
      execFileSync("git", ["diff", "HEAD", "--name-only"], {
        encoding: "utf8",
      }).trim().length > 0 ||
      [
        ...Object.keys(
          JSON.parse(await readFile(`${output}/dependencies.json`, "utf8"))
            .inputs,
        ),
        ...sqlPaths,
        "deployment/bricks/host-pins.json",
        "deployment/bricks/native-pins.json",
        "deployment/bricks/definer-pins.json",
        "deployment/bricks/trigger-policy.json",
        "deployment/bricks/install.py",
        "deployment/bricks/launcher.sh",
        "deployment/bricks/guard.py",
        "package-lock.json",
      ].some(
        (path) =>
          !dependency(path) &&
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
