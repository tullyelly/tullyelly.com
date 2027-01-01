import type { DatabaseSession } from "./engine";
import type { LaunchGroup } from "./launch-groups";

// Complement the host's artifact, native privilege and dependency pins. The
// runtime may call exactly the approved methods and cannot use tables directly.
export const launchSessionSql = `WITH methods(method,args) AS (
 VALUES ('ready',''),('save','uuid, jsonb, text'),('commit','uuid, text'),('read','uuid, jsonb')
), expected AS (
 SELECT base||'_'||method||'_v1' method_name,args FROM unnest($4::text[]) b(base) CROSS JOIN methods
), exposed AS (
 SELECT n.nspname||'.'||p.proname method_name,oidvectortypes(p.proargtypes) args,
 p.prosecdef AND p.prokind='f' AND p.proconfig=ARRAY['search_path=pg_catalog, pg_temp']
 AND pg_get_userbyid(p.proowner)=$3||'_'||split_part(p.proname,'_',1)||'_owner'
 AND NOT has_function_privilege(p.oid,'EXECUTE WITH GRANT OPTION') AS isolated
 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
 WHERE n.nspname IN ('collections_api','experiences_api')
 AND has_function_privilege(p.oid,'EXECUTE')
)
SELECT current_database()='tullyelly_db' AND current_user=session_user AND session_user=$1::name
 AND current_setting('neon.branch_id',true)=$2 AND current_setting('transaction_isolation')='read committed'
 AND has_schema_privilege($3||'_api','USAGE')
 AND NOT EXISTS(SELECT FROM pg_namespace n WHERE n.nspname NOT IN ('pg_catalog','information_schema','public',$3||'_api')
 AND n.nspname !~ '^pg_(temp|toast)' AND has_schema_privilege(n.oid,'USAGE'))
 AND EXISTS(SELECT FROM pg_roles r WHERE rolname=session_user AND rolcanlogin AND rolconnlimit=2
 AND NOT (rolsuper OR rolinherit OR rolcreaterole OR rolcreatedb OR rolreplication OR rolbypassrls)
 AND rolvaliduntil>clock_timestamp() AND rolvaliduntil<=clock_timestamp()+interval '2160 hours'
 AND rolvaliduntil >= $5::timestamptz AND rolconfig IS NULL
 AND NOT EXISTS(SELECT FROM pg_auth_members WHERE member=r.oid)
 AND NOT EXISTS(SELECT FROM pg_db_role_setting WHERE setrole=r.oid))
 AND NOT EXISTS(SELECT FROM expected e FULL JOIN exposed a USING(method_name,args)
 WHERE e.method_name IS NULL OR a.isolated IS NOT TRUE)
 AND NOT EXISTS(SELECT FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
 WHERE n.nspname NOT IN ('pg_catalog','information_schema') AND n.nspname !~ '^pg_(temp|toast)'
 AND (CASE WHEN c.relkind='S' THEN has_sequence_privilege(c.oid,'USAGE,SELECT,UPDATE')
 WHEN c.relkind IN ('r','p','v','m','f') THEN has_table_privilege(c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
 OR has_any_column_privilege(c.oid,'SELECT,INSERT,UPDATE,REFERENCES') ELSE false END))
 AS trusted`;

export async function checkLaunchSession(
  db: DatabaseSession,
  group: LaunchGroup,
  development: boolean,
  approved: string[],
  expiresAt: string,
) {
  if (!approved.length || typeof development !== "boolean")
    throw Error("GROUP_POLICY_MISMATCH");
  await db.query("SET LOCAL search_path=pg_catalog,pg_temp");
  const result = await db.query(launchSessionSql, [
    group + "_runtime_" + (development ? "dev" : "prod"),
    development ? "br-crimson-fog-ae22ws22" : "br-withered-snow-aea0yck6",
    group,
    approved,
    expiresAt,
  ]);
  if (result.rows.length !== 1 || result.rows[0]?.trusted !== true)
    throw Error("GROUP_POLICY_MISMATCH");
}
