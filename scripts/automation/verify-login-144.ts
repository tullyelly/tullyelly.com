import { nativePolicySql } from "./catalog";
import { runClosedProof } from "./closed-host-proof";
export { configuration } from "./closed-host-proof";

export const proofSql = `SELECT current_database()='tullyelly_db'
 AND current_setting('neon.branch_id',true)=$1 AND current_user=session_user AND session_user=$2::name
 AND current_setting('transaction_read_only')='on'
 AND EXISTS(SELECT FROM pg_roles r WHERE r.rolname=session_user AND r.rolcanlogin
 AND r.rolvaliduntil=$3::timestamptz AND r.rolvaliduntil>clock_timestamp()
 AND NOT (r.rolsuper OR r.rolinherit OR r.rolcreatedb OR r.rolcreaterole OR r.rolreplication OR r.rolbypassrls)
 AND r.rolconnlimit=2 AND r.rolconfig IS NULL AND NOT EXISTS(SELECT FROM pg_auth_members WHERE member=r.oid))
 AND NOT EXISTS(SELECT FROM pg_namespace n WHERE n.nspname NOT IN ('pg_catalog','information_schema','public')
 AND n.nspname !~ '^pg_(temp|toast)' AND has_schema_privilege(n.oid,'USAGE,CREATE'))
 AND NOT EXISTS(SELECT FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
 WHERE n.nspname IN ('collections_api','experiences_api') AND has_function_privilege(p.oid,'EXECUTE'))
 AND NOT EXISTS(SELECT FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
 WHERE n.nspname NOT IN ('pg_catalog','information_schema') AND n.nspname !~ '^pg_(temp|toast)'
 AND CASE WHEN c.relkind='S' THEN has_sequence_privilege(c.oid,'USAGE,SELECT,UPDATE')
 WHEN c.relkind IN ('r','p','v','m','f') THEN has_table_privilege(c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
 OR has_any_column_privilege(c.oid,'SELECT,INSERT,UPDATE,REFERENCES') ELSE false END)
 AND (${nativePolicySql})='793a79a611960fa551d8656758b301abc72585a663c1b19162a33fe9a4a6b319' AS trusted`;

if (typeof require !== "undefined" && require.main === module)
  runClosedProof("144", async (db, _target, user, branch, expires) => {
    const result = await db.query(proofSql, [branch, user, expires]);
    if (result.rows.length !== 1 || result.rows[0]?.trusted !== true)
      throw Error("STOP");
  });
