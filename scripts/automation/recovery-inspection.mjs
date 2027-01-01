// Offline. Render a single catalog SELECT, never an executor or login probe.
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { hash } from "../manual-migration.mjs";

const canonical = "136_experiences_dev_login.sql";
const checksum =
  "05e01c37f9daea1c59256c09acf4e8fc213e53f610a2ef1d69986cc3b2281b81";
export function inspection() {
  const sql = readFileSync("db/operations/136_assertions.sql", "utf8");
  if (
    hash(sql) !==
      "d729fc0efb6b68caf46ebf9d44ea05fd66f2c300ca38a50fa4b735f77b89f92d" ||
    hash(readFileSync("db/migrations/" + canonical)) !== checksum
  )
    throw Error("Unreviewed 136 baseline");
  // Inspect the expected operator's rights independently of the read-only observer.
  const conditions = Array.from(
    sql.matchAll(
      /\bIF\s+((?:EXISTS|NOT EXISTS|current_database|\()[\s\S]*?)\s+THEN\s+RAISE EXCEPTION/g,
    ),
    (m) =>
      m[1]
        .replaceAll("current_user", "'tullyelly_admin'")
        .replaceAll("session_user", "'tullyelly_admin'"),
  );
  if (conditions.length !== 30 || conditions.some((s) => s.includes(";")))
    throw Error("Incomplete projection");
  conditions.push(
    `NOT EXISTS(SELECT FROM dojo.schema_migration WHERE filename='${canonical}' AND checksum='${checksum}' AND checksum_algorithm='sha256' AND status='applied' AND applied_at IS NOT NULL AND error_message IS NULL)`,
  );
  // A committed replacement is never permission to retry or evidence of host installation.
  conditions.push(
    `EXISTS(SELECT FROM dojo.audit_log WHERE request_id='WU-1662:dev:136:recovery'
      HAVING count(*)>1 OR (count(*)=1 AND (current_setting('neon.branch_id',true) IS DISTINCT FROM 'br-crimson-fog-ae22ws22'
      OR count(*) FILTER (WHERE actor_user_id='3139edc3-2957-4804-aabc-814070eab5d2'
        AND action='experiences.credential.replacement.v1' AND feature_key=action AND effect='success'
        AND meta=jsonb_build_object('enabled',false,'baseline',136,'host','pending'))<>1)))`,
  );
  return `WITH checks AS (SELECT current_setting('neon.branch_id',true) branch, ARRAY[${conditions.map((s) => "(" + s + ") IS NOT FALSE").join(",\n")}] failed)
 SELECT branch,array_positions(failed,true) AS failures,
 CASE WHEN true=ANY(failed) THEN 'stop: reconcile state'
 WHEN EXISTS(SELECT FROM dojo.audit_log WHERE request_id='WU-1662:dev:136:recovery') THEN 'disabled: replacement recorded, do not replay, verify host evidence separately'
 WHEN branch='br-crimson-fog-ae22ws22' THEN 'disabled: owner authentication proof pending'
 ELSE 'excluded: no recovery' END AS disposition
 FROM checks`;
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.length !== 2) throw Error("No arguments allowed");
  console.log(inspection());
}
