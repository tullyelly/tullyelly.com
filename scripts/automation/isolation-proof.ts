import type { DatabaseSession } from "./engine";
import { groupInspection } from "./group-inspect";

// Owner-only, development only. Require denial before routine resolution.
// No valid request ID or payload, even if the schema boundary changes.
const targets = [
  ["automation_api", "bricks_save_v1"],
  ["cardattack_api", "memberships_add_v1"],
] as const;

export async function isolationProof(db: DatabaseSession) {
  await db.query("BEGIN ISOLATION LEVEL READ COMMITTED READ ONLY");
  try {
    await db.query("SET LOCAL search_path=pg_catalog,pg_temp");
    await db.query("SET LOCAL statement_timeout='15s'");
    if ((await db.query(groupInspection)).rows[0]?.trusted !== true)
      throw Error("POLICY");
    for (const [schema, routine] of targets) {
      await db.query("SAVEPOINT isolation_probe");
      try {
        await db.query(`SELECT ${schema}.${routine}(NULL::uuid,NULL::jsonb)`);
      } catch (error) {
        if (!(
          error instanceof Error &&
          "code" in error &&
          error.code === "42501" &&
          error.message === `permission denied for schema ${schema}`
        ))
          throw Error("UNEXPECTED_DENIAL");
        await db.query("ROLLBACK TO SAVEPOINT isolation_probe");
        await db.query("RELEASE SAVEPOINT isolation_probe");
        continue;
      }
      throw Error("UNEXPECTED_ACCESS");
    }
  } finally {
    await db.query("ROLLBACK");
  }
}
