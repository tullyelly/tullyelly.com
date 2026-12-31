import {
  nativePolicySql,
  ownerNativePolicySql,
  definerDependencySql,
} from "./catalog";
import type { DatabaseSession } from "./engine";
import { experiencesCatalog } from "./experiences-catalog";
import { pilotSql, type Pilot } from "./writer-groups";

const native =
  "793a79a611960fa551d8656758b301abc72585a663c1b19162a33fe9a4a6b319";
const dependencies = {
  experiences_lcs_owner:
    "79b70b384787d90c70a3985bc4dbb00ac7a72b95fbd11c6ee02b74e546a836cd",
  experiences_postal_owner:
    "35ab5965589f880f4a95671a7899cef45c1552195dc91c0e12b71f8b8d7d00a8",
};
export const groupInspection = `SELECT session_user='experiences_runtime_dev' AND current_user=session_user
 AND current_database()='tullyelly_db' AND current_setting('neon.branch_id',true)='br-crimson-fog-ae22ws22'
 AND current_setting('transaction_isolation')='read committed'
 AND (${experiencesCatalog})
 AND (${nativePolicySql})='${native}'
 ${Object.entries(dependencies)
   .map(
     ([
       role,
       pin,
     ]) => `AND (${ownerNativePolicySql.replaceAll("bricks_routine_owner", role)})='${native}'
 AND (${definerDependencySql.replaceAll("bricks_routine_owner", role)})='${pin}'`,
   )
   .join("\n")} AS trusted`;

export async function inspectGroup(
  db: DatabaseSession,
  operation: Pilot,
  approval: string,
) {
  const session = (await db.query(groupInspection)).rows[0];
  if (session?.trusted !== true) throw Error("GROUP_POLICY_MISMATCH");
  if (
    (await db.query(pilotSql[operation].ready)).rows[0]?.approval !== approval
  )
    throw Error("OPERATION_DISABLED");
  return session;
}
