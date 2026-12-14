/** Offline forward-only preparation. Applied 105 and its artifacts are immutable. */
import { readFileSync, writeFileSync, unlinkSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { sqlRoutineBodyHashes } from "./sql-source";
import {
  routineNativePolicySql,
  ownerNativePolicySql,
  definerDependencySql,
} from "./catalog";
import { prepare } from "../manual-migration.mjs";
const sha = (s: string) => createHash("sha256").update(s).digest("hex");
const appliedPath = "db/migrations/105_bricks_automation_boundary.sql";
const applied = readFileSync(appliedPath, "utf8");
const appliedSha =
  "efef0a337369779f6f9fec2fbabd594516757ec11960dcd17382be63b492fec3";
if (sha(applied) !== appliedSha)
  throw new Error("Applied 105 must remain unchanged");
const policyPath = "db/migrations/106_bricks_application_policy.sql";
const enrollmentPath = "db/migrations/107_bricks_runtime_enrollment.sql";
const pins = JSON.parse(
  readFileSync("deployment/bricks/native-pins.json", "utf8"),
);
const dependencies = JSON.parse(
  readFileSync("deployment/bricks/definer-pins.json", "utf8"),
);
if (
  pins.development !== pins.production ||
  dependencies.development !== dependencies.production
)
  throw new Error(
    "Targets differ; review per-environment SQL before preparation",
  );
const definitions = (source: string) => [
  ...source.matchAll(
    /CREATE (?:OR REPLACE )?FUNCTION (automation_api|automation_private)\.(\w+)\(([^)]*)\) RETURNS ([\w\[\]]+)\s+LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS \$(\w+)\$([\s\S]*?)\$\5\$;/g,
  ),
];
const assertions = (sources: string[]) => {
  const effective = new Map<string, RegExpMatchArray>();
  for (const source of sources)
    for (const d of definitions(source)) effective.set(`${d[1]}.${d[2]}`, d);
  if (effective.size !== 7) throw new Error("Reviewed function set changed");
  const oids: Record<string, number> = {
    name: 19,
    text: 25,
    boolean: 16,
    jsonb: 3802,
    uuid: 2950,
    date: 1082,
    "text[]": 1009,
  };
  let sql = `DO $verify$ BEGIN\n IF current_database()<>'tullyelly_db' OR current_setting('neon.branch_id',true) IS NULL OR current_setting('neon.branch_id',true) NOT IN ('br-crimson-fog-ae22ws22','br-withered-snow-aea0yck6') THEN RAISE EXCEPTION 'wrong target'; END IF;\n`;
  for (const [name, d] of effective) {
    const args = d[3].trim()
      ? d[3]
          .split(",")
          .map((p) => oids[p.trim().split(/\s+/)[1]])
          .join(" ")
      : "";
    sql += ` IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='${d[1]}' AND p.proname='${d[2]}' AND p.proargtypes::text='${args}' AND p.prorettype=${oids[d[4]]} AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') IN (${sqlRoutineBodyHashes(
      d[6],
    )
      .map((h) => `'${h}'`)
      .join(
        ",",
      )}) AND p.prosecdef AND p.provolatile='v' AND p.proparallel='u' AND NOT p.proleakproof AND p.prokind='f' AND p.prolang=(SELECT oid FROM pg_language WHERE lanname='plpgsql') AND pg_get_userbyid(p.proowner)='bricks_routine_owner' AND p.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[]) THEN RAISE EXCEPTION 'routine definition/policy drift: ${name}'; END IF;\n`;
  }
  sql += ` IF (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname IN ('automation_api','automation_private'))<>7 OR EXISTS(SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace CROSS JOIN LATERAL aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl WHERE n.nspname IN ('automation_api','automation_private') AND acl.grantee=0) THEN RAISE EXCEPTION 'routine surface drift'; END IF;\nEND $verify$;\n`;
  return sql;
};
const original = assertions([applied]);
const target = `r:=CASE current_setting('neon.branch_id',true) WHEN 'br-crimson-fog-ae22ws22' THEN 'bricks_runtime_dev' WHEN 'br-withered-snow-aea0yck6' THEN 'bricks_runtime_prod' END;`;
let replacement = readFileSync("db/operations/106_policy_source.sql", "utf8")
  .replace("__RUNTIME_PLATFORM_SQL__", routineNativePolicySql)
  .replace("__OWNER_PLATFORM_SQL__", ownerNativePolicySql)
  .replace("__PLATFORM_SHA__", pins.development)
  .replace("__PLATFORM_SHA__", pins.development)
  .replace("__DEFINER_DEPENDENCY_SQL__", definerDependencySql)
  .replace("__DEFINER_SHA__", dependencies.development);
if (/__[A-Z_]+__/.test(replacement)) throw new Error("Unresolved SQL template");
let policy = `-- WU-1409; replaces the UNAPPLIED provider-hardening 106.\n-- James executes canonical then ledger; 105 is immutable. No provider ACL changes.\n-- Repair only: all controls and logins remain disabled. No credential or build.\nBEGIN;\nSET LOCAL search_path=pg_catalog,pg_temp;\nSET LOCAL lock_timeout='5s';\nSET LOCAL statement_timeout='120s';\nSELECT pg_advisory_xact_lock(hashtextextended('cipher:schema-migrations',0));\n${original}
DO $guard$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM dojo.schema_migration WHERE filename='105_bricks_automation_boundary.sql' AND checksum='${appliedSha}' AND checksum_algorithm='sha256' AND status='applied' AND error_message IS NULL) OR EXISTS(SELECT 1 FROM dojo.schema_migration WHERE filename LIKE '106%' OR filename LIKE '107%') THEN RAISE EXCEPTION '106: predecessor/history conflict'; END IF;
 IF EXISTS(SELECT 1 FROM automation_private.control WHERE read_enabled OR write_enabled) OR EXISTS(SELECT 1 FROM automation_private.client WHERE enabled OR can_read OR can_write) OR EXISTS(SELECT 1 FROM pg_roles WHERE rolname IN ('bricks_runtime_dev','bricks_runtime_prod') AND rolcanlogin) THEN RAISE EXCEPTION '106: installation must be disabled'; END IF;
 IF NOT has_schema_privilege(current_user,'automation_api','CREATE') OR NOT has_schema_privilege(current_user,'automation_private','CREATE') OR
    NOT has_table_privilege(current_user,'automation_private.control','UPDATE') OR NOT has_table_privilege(current_user,'automation_private.client','INSERT,UPDATE') OR
    NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname=current_user AND rolcreaterole) OR
    NOT EXISTS(SELECT 1 FROM pg_auth_members WHERE member=(SELECT oid FROM pg_roles WHERE rolname=current_user) AND roleid=(SELECT oid FROM pg_roles WHERE rolname='bricks_routine_owner') AND admin_option) THEN RAISE EXCEPTION '106: use existing table-owning operator with role administration'; END IF;
END $guard$;
-- Keep the operator's original role membership options, including managed grantor.
SELECT set_config('bricks.migration_membership',coalesce((SELECT jsonb_agg(jsonb_build_object('grantor',grantor,'admin_option',admin_option,'inherit_option',inherit_option,'set_option',set_option) ORDER BY grantor) FROM pg_auth_members WHERE member=(SELECT oid FROM pg_roles WHERE rolname=current_user) AND roleid=(SELECT oid FROM pg_roles WHERE rolname='bricks_routine_owner')),'[]'::jsonb)::text,true);
DO $operator$ BEGIN
 EXECUTE format('GRANT bricks_routine_owner TO %I WITH INHERIT TRUE, SET TRUE GRANTED BY %I',current_user,current_user);
END $operator$;
${replacement}
DO $binding$ DECLARE r name; BEGIN
 ${target}
 IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname=r) THEN
  EXECUTE format('CREATE ROLE %I NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS CONNECTION LIMIT 2',r);
 END IF;
 IF r='bricks_runtime_dev' AND NOT EXISTS(SELECT 1 FROM pg_auth_members WHERE roleid=(SELECT oid FROM pg_roles WHERE rolname=r) AND member=(SELECT oid FROM pg_roles WHERE rolname='neondb_owner')) THEN EXECUTE format('GRANT %I TO neondb_owner WITH ADMIN TRUE, INHERIT FALSE, SET FALSE',r); END IF;
 EXECUTE format('GRANT USAGE ON SCHEMA automation_api TO %I',r);
 EXECUTE format('GRANT EXECUTE ON FUNCTION automation_api.health_v1(),automation_api.commit_check_v1(),automation_api.bricks_read_v1(text,date,uuid),automation_api.bricks_save_v1(uuid,jsonb) TO %I',r);
 IF r='bricks_runtime_dev' THEN EXECUTE format('GRANT EXECUTE ON FUNCTION automation_api.development_verify_v1() TO %I',r); END IF;
 UPDATE automation_private.control SET branch_id=current_setting('neon.branch_id',true),read_enabled=false,write_enabled=false,revision=revision+1 WHERE singleton;
 IF NOT FOUND THEN RAISE EXCEPTION '106: control missing'; END IF;
 UPDATE automation_private.client SET enabled=false,can_read=false,can_write=false,revision=revision+1;
 INSERT INTO automation_private.client(login,actor_id,expires_at) VALUES(r,'3139edc3-2957-4804-aabc-814070eab5d2'::uuid,clock_timestamp())
 ON CONFLICT(login) DO UPDATE SET enabled=false,can_read=false,can_write=false,revision=automation_private.client.revision+1;
 IF NOT EXISTS(SELECT 1 FROM automation_private.client WHERE login=r AND actor_id='3139edc3-2957-4804-aabc-814070eab5d2'::uuid) THEN RAISE EXCEPTION '106: actor mismatch'; END IF;
END $binding$;
DO $restore_operator$ DECLARE prior record; BEGIN
 SELECT * INTO prior FROM jsonb_to_recordset(current_setting('bricks.migration_membership')::jsonb) AS original(grantor oid,admin_option boolean,inherit_option boolean,set_option boolean) WHERE grantor=(SELECT oid FROM pg_roles WHERE rolname=current_user);
 IF FOUND THEN
  EXECUTE format('GRANT bricks_routine_owner TO %I WITH ADMIN %s, INHERIT %s, SET %s GRANTED BY %I',current_user,prior.admin_option,prior.inherit_option,prior.set_option,current_user);
 ELSE
  EXECUTE format('REVOKE bricks_routine_owner FROM %I GRANTED BY %I',current_user,current_user);
 END IF;
 IF coalesce((SELECT jsonb_agg(jsonb_build_object('grantor',grantor,'admin_option',admin_option,'inherit_option',inherit_option,'set_option',set_option) ORDER BY grantor) FROM pg_auth_members WHERE member=(SELECT oid FROM pg_roles WHERE rolname=current_user) AND roleid=(SELECT oid FROM pg_roles WHERE rolname='bricks_routine_owner')),'[]'::jsonb) IS DISTINCT FROM current_setting('bricks.migration_membership')::jsonb THEN RAISE EXCEPTION '106: operator membership changed'; END IF;
END $restore_operator$;
`;
const corrected = assertions([applied, replacement]);
const disabled = `DO $disabled$ DECLARE r name; BEGIN
 ${target}
 IF cardinality(automation_private.issues_v1(r))<>0 THEN RAISE EXCEPTION '106: application security policy mismatch: %',automation_private.issues_v1(r); END IF;
 IF NOT EXISTS(SELECT 1 FROM automation_private.control WHERE singleton AND branch_id=current_setting('neon.branch_id',true) AND NOT read_enabled AND NOT write_enabled) OR
 EXISTS(SELECT 1 FROM automation_private.client WHERE enabled OR can_read OR can_write) OR
 EXISTS(SELECT 1 FROM pg_roles WHERE rolname IN ('bricks_runtime_dev','bricks_runtime_prod') AND rolcanlogin) OR
 NOT EXISTS(SELECT 1 FROM automation_private.client WHERE login=r AND actor_id='3139edc3-2957-4804-aabc-814070eab5d2'::uuid) THEN RAISE EXCEPTION '106: disabled environment binding mismatch'; END IF;
END $disabled$;\n`;
policy += corrected + disabled + "COMMIT;\n";
writeFileSync(policyPath, policy);
writeFileSync("db/operations/106_assertions.sql", corrected + disabled);
prepare(
  policyPath,
  "db/operations/106_assertions.sql",
  "db/operations/106_record_applied.sql",
);
const enrolled = `DO $enrolled$ DECLARE r name; BEGIN
 ${target}
 IF cardinality(automation_private.issues_v1(r))<>0 OR NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname=r AND rolcanlogin AND rolvaliduntil>clock_timestamp()) OR
 NOT EXISTS(SELECT 1 FROM automation_private.control WHERE singleton AND branch_id=current_setting('neon.branch_id',true) AND read_enabled AND write_enabled) OR
 NOT EXISTS(SELECT 1 FROM automation_private.client WHERE login=r AND enabled AND can_read AND can_write AND expires_at>clock_timestamp()) OR
 EXISTS(SELECT 1 FROM automation_private.client WHERE login<>r AND (enabled OR can_read OR can_write)) THEN RAISE EXCEPTION '107: enrollment mismatch'; END IF;
END $enrolled$;\n`;
const enrollment = `-- WU-1409; SEPARATE OWNER APPROVAL after disabled 106 verification.\n-- Enrolls the environment login for 90 days. No password; root writer stays disabled.\nBEGIN;\nSET LOCAL search_path=pg_catalog,pg_temp;\nSET LOCAL lock_timeout='5s';\nSET LOCAL statement_timeout='120s';\nSELECT pg_advisory_xact_lock(hashtextextended('cipher:schema-migrations',0));\n${corrected}
DO $guard$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM dojo.schema_migration WHERE filename='106_bricks_application_policy.sql' AND checksum='${sha(policy)}' AND status='applied' AND error_message IS NULL) OR EXISTS(SELECT 1 FROM dojo.schema_migration WHERE filename LIKE '107%') THEN RAISE EXCEPTION '107: predecessor/history conflict'; END IF;
END $guard$;
${disabled}
DO $enroll$ DECLARE r name; BEGIN
 ${target}
 EXECUTE format('ALTER ROLE %I LOGIN VALID UNTIL %L',r,clock_timestamp()+interval '90 days');
 UPDATE automation_private.client SET enabled=true,can_read=true,can_write=true,expires_at=clock_timestamp()+interval '90 days',revision=revision+1 WHERE login=r;
 IF NOT FOUND THEN RAISE EXCEPTION '107: client missing'; END IF;
 UPDATE automation_private.control SET read_enabled=true,write_enabled=true,revision=revision+1 WHERE singleton;
END $enroll$;
${enrolled}COMMIT;\n`;
writeFileSync(enrollmentPath, enrollment);
writeFileSync("db/operations/107_assertions.sql", corrected + enrolled);
prepare(
  enrollmentPath,
  "db/operations/107_assertions.sql",
  "db/operations/107_record_applied.sql",
);
const retired = "db/migrations/106_bricks_runtime_enrollment.sql";
if (existsSync(retired)) unlinkSync(retired);
console.log(
  "Prepared forward-only 106 policy repair and separately approved 107 enrollment; nothing executed. Applied 105 untouched.",
);
