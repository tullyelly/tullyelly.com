/** Owner-only private diagnostic. Never invoke through the application or a writer. */
import { Client } from "pg";
import { createHash } from "node:crypto";
import { lstatSync, readFileSync, realpathSync } from "node:fs";
import { userInfo } from "node:os";
import { experiencesDevelopmentConnection, requireGroupTls } from "./security";
import { disabledProof, directDenialProof } from "./disabled-proof";
import type { DatabaseSession } from "./engine";
import { inflightProof } from "./inflight-proof";
import { connectedProof } from "./connected-proof";
import { isolationProof } from "./isolation-proof";
const root = "/opt/tullyelly-automation/experiences-dev";
const dir = "/etc/tullyelly-experiences-dev";
const pin = "75684ac23bd0fbdcfa6913526f1b7af97bbf7d8b0f9d65f9108664f1fdd74f77";
let stage = "host";
let rejected = false;
function check(ok: boolean) {
  if (!ok) throw Error("STOP");
}
function file(path: string, mode: number, gid: number) {
  const s = lstatSync(path);
  check(
    realpathSync(path) === path &&
      s.isFile() &&
      s.nlink === 1 &&
      s.uid === 0 &&
      s.gid === gid &&
      (s.mode & 0o7777) === mode,
  );
  return readFileSync(path);
}
async function main() {
  const { username, gid } = userInfo();
  const inflight =
    process.argv.length === 3 &&
    process.argv[2] === "--inflight" &&
    process.stdin.isTTY;
  const connected =
    process.argv.length === 3 &&
    process.argv[2] === "--connected" &&
    process.stdin.isTTY;
  const replacement =
    process.argv.length === 3 &&
    process.argv[2] === "--replacement" &&
    !process.stdin.isTTY;
  check(
    username === "tullyelly-experiences-dev" &&
      gid !== 0 &&
      (process.argv.length === 2 || replacement || connected || inflight),
  );
  const parent = lstatSync(dir);
  check(
    parent.uid === 0 &&
      parent.gid === gid &&
      parent.isDirectory() &&
      (parent.mode & 0o7777) === 0o750,
  );
  const raw = file(root + "/manifest.json", 0o444, 0);
  const hash = (b: Buffer) => createHash("sha256").update(b).digest("hex");
  check(hash(raw) === pin);
  const m = JSON.parse(raw.toString());
  for (const [name, key, mode] of [
    ["runner.cjs", "runnerSha", 0o444],
    ["launcher.sh", "launcherSha", 0o555],
    ["guard.py", "guardSha", 0o444],
    ["package-lock.json", "lockSha", 0o444],
    ["node", "nodeSha", 0o555],
  ] as const)
    check(hash(file(root + "/" + name, mode, 0)) === m[key]);
  const p = JSON.parse(file(dir + "/policy.json", 0o640, gid).toString());
  check(
    p.manifestSha === pin &&
      p.environment === "development" &&
      p.actorId === "3139edc3-2957-4804-aabc-814070eab5d2" &&
      p.writeEnabled === false &&
      p.readEnabled === false &&
      p.developmentProofEnabled === false &&
      Object.keys(p.approvals).length === 0 &&
      Date.parse(p.expiresAt) > Date.now(),
  );
  stage = "credential format and host pin";
  const config = experiencesDevelopmentConnection(
    JSON.parse(
      (replacement
        ? readFileSync(0)
        : file(dir + "/secret.json", 0o640, gid)
      ).toString(),
    ),
    m.hostPins.development,
  );
  const db = new Client(config);
  db.on("error", () => {
    process.exitCode = 1;
  });
  try {
    stage = "login and TLS";
    try {
      await db.connect();
    } catch (error) {
      // Authentication failure alone never authorizes a change.
      if (error instanceof Error && "code" in error && error.code === "28P01") {
        requireGroupTls(db.connection.stream);
        rejected = true;
      }
      throw error;
    }
    requireGroupTls(db.connection.stream);
    stage = "target, permissions and disabled gates";
    await disabledProof(db as unknown as DatabaseSession);
    if (!replacement) {
      stage = "cross-group schema denial";
      await isolationProof(db as unknown as DatabaseSession);
    }
    if (inflight) {
      stage = "in-flight save denial";
      await inflightProof(db as unknown as DatabaseSession, () =>
        console.log(
          "Waiting. Run inflight-denial.sql in development within two minutes.",
        ),
      );
      await disabledProof(db as unknown as DatabaseSession);
    }
    if (connected) {
      stage = "connected session";
      await connectedProof(db as unknown as DatabaseSession);
      stage = "disabled gates after disconnect test";
      await disabledProof(db as unknown as DatabaseSession);
    }
    stage = "direct save denial";
    await directDenialProof(db as unknown as DatabaseSession);
  } finally {
    await db.end();
  }
  check(!process.exitCode);
  if (inflight)
    console.log(
      "Four save attempts denied. Rolled back. Check the console result separately.",
    );
  if (!replacement)
    console.log("Bricks and CardAttack schema access denied. Rolled back.");
  console.log("LCS and USPS readiness and direct saves denied. Rolled back.");
}
main().catch(() => {
  if (rejected && !process.exitCode) {
    console.error(
      "Stored login rejected over TLS. Keep both operations disabled.",
    );
    process.exitCode = 42;
    return;
  }
  console.error("Stopped during " + stage + ". Leave access disabled.");
  process.exitCode = 1;
});
