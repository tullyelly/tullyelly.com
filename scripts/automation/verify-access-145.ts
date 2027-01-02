import { runClosedProof, type Target } from "./closed-host-proof";
import { nativePolicySql } from "./catalog";
import { checkLaunchSession } from "./launch-session";
import type { DatabaseSession } from "./engine";

const api = {
  collections: ["trade", "sets", "link"],
  experiences: ["lcs", "postal", "meal", "antique", "play", "listen"],
} as const;

export const identitySql = `SELECT current_setting('transaction_read_only')='on'
 AND current_database()='tullyelly_db' AND current_setting('neon.branch_id',true)=$1
 AND current_user=session_user AND session_user=$2::name
 AND EXISTS(SELECT FROM pg_roles WHERE rolname=session_user AND rolvaliduntil=$3::timestamptz)
 AND (${nativePolicySql})='793a79a611960fa551d8656758b301abc72585a663c1b19162a33fe9a4a6b319' AS trusted`;

export async function verifyAccess(
  db: DatabaseSession,
  target: Target,
  user: string,
  branch: string,
  expiry: string,
) {
  const group = target.startsWith("collections-")
    ? "collections"
    : "experiences";
  const names = api[group].map((name) => group + "_api." + name);
  const result = await db.query(identitySql, [branch, user, expiry]);
  if (result.rows.length !== 1 || result.rows[0]?.trusted !== true)
    throw Error("IDENTITY");
  await checkLaunchSession(db, group, target.endsWith("-dev"), names, expiry);
  for (const name of names) {
    await db.query("SAVEPOINT closed_operation");
    try {
      await db.query("SELECT " + name + "_ready_v1()");
      throw Error("UNEXPECTED_APPROVAL");
    } catch (error) {
      if (!(
        error instanceof Error &&
        "code" in error &&
        error.code === "42501" &&
        error.message === "OPERATION_DISABLED"
      )) {
        console.error("Unexpected readiness result for " + name);
        throw error;
      }
      await db.query("ROLLBACK TO SAVEPOINT closed_operation");
      await db.query("RELEASE SAVEPOINT closed_operation");
    }
  }
}
if (typeof require !== "undefined" && require.main === module)
  runClosedProof("145", verifyAccess);
