import { groupInspection } from "./group-inspect";
import { pilotSql } from "./writer-groups";
import type { DatabaseSession } from "./engine";

export async function disabledProof(db: DatabaseSession) {
  await db.query("BEGIN READ ONLY");
  await db.query("SET LOCAL search_path=pg_catalog,pg_temp");
  if ((await db.query(groupInspection)).rows[0]?.trusted !== true)
    throw Error("POLICY");
  for (const { ready } of Object.values(pilotSql)) {
    await db.query("SAVEPOINT probe");
    try {
      await db.query(ready);
    } catch (error) {
      if (!(
        error instanceof Error &&
        "code" in error &&
        error.code === "42501" &&
        error.message === "OPERATION_DISABLED"
      ))
        throw error;
      await db.query("ROLLBACK TO SAVEPOINT probe");
      await db.query("RELEASE SAVEPOINT probe");
      continue;
    }
    throw Error("UNEXPECTED_ACCESS");
  }
  await db.query("ROLLBACK");
}

// James only. The writing guard takes FOR SHARE locks before rejecting a
// disabled call. READ ONLY would fail on the lock, proving nothing about ACLs.
export async function directDenialProof(db: DatabaseSession) {
  await db.query("BEGIN ISOLATION LEVEL READ COMMITTED");
  try {
    await db.query("SET LOCAL search_path=pg_catalog,pg_temp");
    await db.query("SET LOCAL lock_timeout='2s'");
    if ((await db.query(groupInspection)).rows[0]?.trusted !== true)
      throw Error("POLICY");
    for (const { save } of Object.values(pilotSql)) {
      await db.query("SAVEPOINT denial");
      try {
        // Empty payload is invalid even if authorization unexpectedly succeeds.
        await db.query(save, [
          "00000000-0000-4000-8000-000000000000",
          "{}",
          "0".repeat(64),
        ]);
      } catch (error) {
        if (!(
          error instanceof Error &&
          "code" in error &&
          error.code === "42501" &&
          error.message === "OPERATION_DISABLED"
        ))
          throw error;
        await db.query("ROLLBACK TO SAVEPOINT denial");
        await db.query("RELEASE SAVEPOINT denial");
        continue;
      }
      throw Error("UNEXPECTED_ACCESS");
    }
  } finally {
    await db.query("ROLLBACK");
  }
}
