/** Owner-operated one-time delegation; never reads or transfers credentials. */
import { constants } from "node:fs";
import { mkdir, lstat, realpath, open, rename, unlink } from "node:fs/promises";
import { homedir, userInfo } from "node:os";
import { dirname, isAbsolute, join } from "node:path";
import { randomUUID } from "node:crypto";
import { operationDigest, safeBricksError } from "./bricks-runtime";
import { BricksLogError } from "../lib/bricks-logging";

async function main() {
  const [mode, flag, envFile, digestFlag, approvedDigest] =
    process.argv.slice(2);
  if (
    !["prepare", "enable"].includes(mode) ||
    flag !== "--connection-file" ||
    !envFile ||
    !isAbsolute(envFile) ||
    (mode === "prepare"
      ? process.argv.length !== 5
      : process.argv.length !== 7 || digestFlag !== "--reviewed-digest")
  )
    throw new BricksLogError("INVALID_CONFIGURATION_COMMAND");
  const uid = process.getuid?.();
  if (!uid) throw new BricksLogError("OWNER_OS_SESSION_REQUIRED");
  const digest = await operationDigest();
  const filename = join(
    homedir(),
    ".config",
    "tullyelly",
    "bricks-logging.json",
  );
  const policy = {
    enabled: true,
    ownerUid: uid,
    ownerName: userInfo().username,
    envFile,
    operationDigest: digest,
  };
  if (mode === "prepare") {
    console.log(
      JSON.stringify({
        filename,
        directoryMode: "0700",
        fileMode: "0600",
        policy,
        database: "not-connected",
        enabled: false,
      }),
    );
    return;
  }
  if (approvedDigest !== digest)
    throw new BricksLogError("OPERATION_REVIEW_REQUIRED");
  const envStat = await lstat(envFile);
  if (
    !envStat.isFile() ||
    envStat.uid !== uid ||
    (envStat.mode & 0o077) !== 0 ||
    (await realpath(envFile)) !== envFile
  )
    throw new BricksLogError("PRIVATE_DATABASE_CONFIGURATION_REQUIRED");
  const directory = dirname(filename);
  await mkdir(directory, { recursive: true, mode: 0o700 });
  const folder = await lstat(directory);
  if (
    !folder.isDirectory() ||
    folder.uid !== uid ||
    (folder.mode & 0o077) !== 0 ||
    (await realpath(directory)) !== directory
  )
    throw new BricksLogError("PRIVATE_OWNER_DIRECTORY_REQUIRED");
  const temporary = join(directory, `bricks-${randomUUID()}.json`);
  try {
    const handle = await open(
      temporary,
      constants.O_WRONLY |
        constants.O_CREAT |
        constants.O_EXCL |
        constants.O_NOFOLLOW,
      0o600,
    );
    try {
      await handle.writeFile(`${JSON.stringify(policy, null, 2)}\n`);
      await handle.sync();
    } finally {
      await handle.close();
    }
    await rename(temporary, filename);
  } finally {
    await unlink(temporary).catch(() => undefined);
  }
  console.log(
    JSON.stringify({
      enabled: true,
      filename,
      operationDigest: digest,
      database: "not-connected",
    }),
  );
}
main().catch((error: unknown) => {
  console.log(JSON.stringify(safeBricksError(error)));
  process.exitCode = 1;
});
