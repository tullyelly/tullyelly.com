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
