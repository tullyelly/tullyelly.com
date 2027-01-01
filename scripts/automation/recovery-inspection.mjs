// Offline. Render a single catalog SELECT, never an executor or login probe.
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { hash } from "../manual-migration.mjs";

const canonical = "138_clear_stop_approval.sql";
const checksum =
  "6d512b4296bf96e2863f049c0c8057f829064b1b3f3c00afa02889401feadebb";
export function inspection() {
  const sql = readFileSync("db/operations/138_assertions.sql", "utf8");
  if (
    hash(sql) !==
      "b91aba0a123683863a51c856a8721403be9f59625717922362683a0d1392c491" ||
    hash(readFileSync("db/migrations/" + canonical)) !== checksum
  )
    throw Error("Unreviewed 138 baseline");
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
  if (conditions.length !== 31 || conditions.some((s) => s.includes(";")))
    throw Error("Incomplete projection");
  conditions.push(
    `NOT EXISTS(SELECT FROM dojo.schema_migration WHERE filename='${canonical}' AND checksum='${checksum}' AND checksum_algorithm='sha256' AND status='applied' AND applied_at IS NOT NULL AND error_message IS NULL)`,
  );
  // Effective privileges include inherited and PUBLIC grants. Never invoke a writer.
  conditions.push(
    `EXISTS(WITH clients(login,api) AS (VALUES
      ((SELECT login::text FROM experiences_private.enrollment WHERE singleton),'experiences_api'),
      ('bricks_runtime_prod','automation_api'),('cardattack_runtime_prod','cardattack_api'),
      ('xp_lcs_runtime_prod','none')
    ), routines AS (
      SELECT p.oid,n.nspname FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
      WHERE n.nspname IN ('experiences_api','automation_api','cardattack_api')
    )
    SELECT FROM clients c LEFT JOIN pg_roles r ON r.rolname=c.login
    WHERE r.oid IS NULL OR (c.api='none' AND r.rolcanlogin)
    OR (SELECT count(*) FROM routines)<>18
    OR EXISTS(SELECT FROM routines f WHERE f.nspname<>c.api
      AND has_function_privilege(r.oid,f.oid,'EXECUTE') IS DISTINCT FROM false))`,
  );
  return `WITH checks AS (SELECT current_setting('neon.branch_id',true) branch, ARRAY[${conditions.map((s) => "(" + s + ") IS NOT FALSE").join(",\n")}] failed)
 SELECT branch,array_positions(failed,true) AS failures,
 CASE WHEN true=ANY(failed) THEN 'stop: reconcile state'
 ELSE 'disabled: cleanup verified, do not replay' END AS disposition,
 (SELECT count(*) FROM automation_private.receipt) AS bricks_receipts,
 (SELECT count(*) FROM cardattack_private.receipt) AS membership_receipts
 FROM checks`;
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.length !== 2) throw Error("No arguments allowed");
  console.log(inspection());
}
