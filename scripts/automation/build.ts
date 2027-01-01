import { installedProfile, experiencesCandidate } from "./profiles";
/** Offline bundle preparation only. No secret, database connection or installation. */
import { routinePolicies } from "./sql-source";
import { build } from "esbuild";
import { readFile, writeFile, mkdir, copyFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { realpathSync } from "node:fs";
import { dirname, relative, isAbsolute } from "node:path";
const sha = (b: string | Buffer) =>
  createHash("sha256").update(b).digest("hex");
async function main() {
  const args = process.argv.slice(2);
  const profile =
    args.length === 2 && args[0] === "--domain" && args[1] === "experiences-dev"
      ? experiencesCandidate
      : installedProfile(
          args.length === 0
            ? "bricks"
            : args.length === 2 && args[0] === "--domain"
              ? args[1]
              : null,
        );
  const { domain, runner } = profile;
  const candidate = domain === "experiences-dev";
  const sqlPaths =
    profile.domain === "experiences-dev" ? [] : profile.migrations;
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
    entryPoints: [runner],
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
    await Promise.all(sqlPaths.map((path) => readFile(path, "utf8")))
  ).join("\n");
  const functions =
    domain === "experiences-dev" ? [] : routinePolicies(sql, domain);
  if (
    profile.domain !== "experiences-dev" &&
    functions.length !== profile.routines
  )
    throw new Error("Unexpected reviewed function surface");
  const pins = JSON.parse(
    await readFile("deployment/bricks/host-pins.json", "utf8"),
  );
  const trigger = JSON.parse(
    await readFile("deployment/bricks/trigger-policy.json", "utf8"),
  );
  if (!candidate) functions.push(trigger);
  await copyFile(process.execPath, `${output}/node`);
  const launcher = (
    await readFile("deployment/bricks/launcher.sh", "utf8")
  ).replaceAll("bricks", domain);
  await writeFile(`${output}/launcher.sh`, launcher);
  let guard = await readFile("deployment/bricks/guard.py", "utf8");
  if (domain !== "bricks")
    guard = guard
      .replaceAll(
        "/etc/tullyelly-automation/bricks-secret.json",
        profile.secret,
      )
      .replaceAll("/etc/tullyelly-automation/bricks.json", profile.config)
      .replaceAll("/etc/tullyelly-automation", `/etc/tullyelly-${domain}`)
      .replaceAll("/var/log/tullyelly-automation/bricks.jsonl", profile.audit)
      .replaceAll("/var/log/tullyelly-automation", dirname(profile.audit));
  await writeFile(`${output}/guard.py`, guard);
  await copyFile("deployment/bricks/install.py", `${output}/install.py`);
  await copyFile("package-lock.json", `${output}/package-lock.json`);
  const manifest = {
    version: 1,
    domain,
    ...(candidate
      ? {
          groupVersion: 1,
          operations: ["card.lcs.save.v1", "experience.postal.save.v1"],
        }
      : {}),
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
        "deployment/bricks/definer-pins-126.json",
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
    // Experiences catalog checks are compiled into the hashed runner.
    hostPins: candidate ? { development: pins.development } : pins,
    definerPins: candidate
      ? {}
      : JSON.parse(
          await readFile("deployment/bricks/definer-pins-126.json", "utf8"),
        ),
    nativePins: candidate
      ? {}
      : JSON.parse(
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
