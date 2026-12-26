/** Offline only. Creates reviewed owner-operated SQL, never opens a database. */
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { prepare } from "../manual-migration.mjs";
import { routineAssertions, routinePolicies } from "./sql-source";
import {
  routineNativePolicySql,
  cardattackOwnerNativePolicySql,
  cardattackDefinerDependencySql,
  cardattackTriggerPolicySql,
} from "./catalog";

const native =
  "793a79a611960fa551d8656758b301abc72585a663c1b19162a33fe9a4a6b319";
const dependencies =
  "0918be939fc44c10fcf2f2ab454e78cd8672d941f8152193d80a7da22ae60286";
const triggers =
  "4e79d1e5cbadfc8092bc70d5c418a87aae053bccfdad4e388539f52230de4142";
const target = `r:=CASE current_setting('neon.branch_id',true) WHEN 'br-crimson-fog-ae22ws22' THEN 'cardattack_runtime_dev' WHEN 'br-withered-snow-aea0yck6' THEN 'cardattack_runtime_prod' END;`;
const guard = `IF current_database()<>'tullyelly_db' OR current_setting('neon.branch_id',true) IS NULL OR current_setting('neon.branch_id',true) NOT IN ('br-crimson-fog-ae22ws22','br-withered-snow-aea0yck6') THEN RAISE EXCEPTION 'wrong target'; END IF;`;
const transaction = `BEGIN;\nSET LOCAL search_path=pg_catalog,pg_temp;\nSET LOCAL lock_timeout='5s';\nSET LOCAL statement_timeout='120s';\nSELECT pg_advisory_xact_lock(hashtextextended('cipher:schema-migrations',0));\n`;
const existingAccess = `WITH entries AS (
 SELECT 'schema' AS kind,namespace.oid AS object,0 AS sub,acl.grantee,acl.grantor,acl.privilege_type,acl.is_grantable FROM pg_namespace namespace CROSS JOIN LATERAL aclexplode(coalesce(namespace.nspacl,acldefault('n',namespace.nspowner))) acl WHERE namespace.nspname NOT IN ('cardattack_api','cardattack_private','pg_catalog','information_schema')
 UNION ALL SELECT 'relation',relation.oid,0,acl.grantee,acl.grantor,acl.privilege_type,acl.is_grantable FROM pg_class relation JOIN pg_namespace namespace ON namespace.oid=relation.relnamespace CROSS JOIN LATERAL aclexplode(coalesce(relation.relacl,acldefault(CASE WHEN relation.relkind='S' THEN 's'::"char" ELSE 'r'::"char" END,relation.relowner))) acl WHERE namespace.nspname NOT IN ('cardattack_api','cardattack_private','pg_catalog','information_schema') AND relation.relkind IN ('r','p','v','m','f','S')
 UNION ALL SELECT 'column',attribute.attrelid,attribute.attnum,acl.grantee,acl.grantor,acl.privilege_type,acl.is_grantable FROM pg_attribute attribute JOIN pg_class relation ON relation.oid=attribute.attrelid JOIN pg_namespace namespace ON namespace.oid=relation.relnamespace CROSS JOIN LATERAL aclexplode(attribute.attacl) acl WHERE namespace.nspname NOT IN ('cardattack_api','cardattack_private','pg_catalog','information_schema')
 UNION ALL SELECT 'function',proc.oid,0,acl.grantee,acl.grantor,acl.privilege_type,acl.is_grantable FROM pg_proc proc JOIN pg_namespace namespace ON namespace.oid=proc.pronamespace CROSS JOIN LATERAL aclexplode(coalesce(proc.proacl,acldefault('f',proc.proowner))) acl WHERE namespace.nspname NOT IN ('cardattack_api','cardattack_private','pg_catalog','information_schema')
 UNION ALL SELECT 'database',database.oid,0,acl.grantee,acl.grantor,acl.privilege_type,acl.is_grantable FROM pg_database database CROSS JOIN LATERAL aclexplode(coalesce(database.datacl,acldefault('d',database.datdba))) acl
 ) SELECT encode(sha256(convert_to(coalesce(jsonb_agg(jsonb_build_array(kind,object,sub,grantee,grantor,privilege_type,is_grantable) ORDER BY kind,object,sub,grantee,grantor,privilege_type),'[]'::jsonb)::text,'UTF8')),'hex') AS hash FROM entries WHERE grantee NOT IN (SELECT oid FROM pg_roles WHERE rolname IN ('cardattack_runtime_dev','cardattack_runtime_prod','cardattack_routine_owner'))`;
// No private helper is installed to expose this broad engineering-only snapshot.
const preservation = `SELECT jsonb_build_object(
 'domain',(SELECT jsonb_object_agg(snapshot.name,snapshot.hash) FROM (
  SELECT 'homie' AS name,encode(sha256(convert_to(coalesce(jsonb_agg(to_jsonb(item) ORDER BY id),'[]'::jsonb)::text,'UTF8')),'hex') AS hash FROM dojo.homie item
  UNION ALL SELECT 'clan',encode(sha256(convert_to(coalesce(jsonb_agg(to_jsonb(item) ORDER BY id),'[]'::jsonb)::text,'UTF8')),'hex') FROM dojo.clan item
  UNION ALL SELECT 'tags',encode(sha256(convert_to(coalesce(jsonb_agg(to_jsonb(item) ORDER BY id),'[]'::jsonb)::text,'UTF8')),'hex') FROM dojo.tags item
  UNION ALL SELECT 'tag_relation',encode(sha256(convert_to(coalesce(jsonb_agg(to_jsonb(item) ORDER BY id),'[]'::jsonb)::text,'UTF8')),'hex') FROM dojo.tag_relation item
  UNION ALL SELECT 'bricks_header',encode(sha256(convert_to(coalesce(jsonb_agg(to_jsonb(item) ORDER BY id),'[]'::jsonb)::text,'UTF8')),'hex') FROM dojo.bricks_header item
  UNION ALL SELECT 'bricks_day',encode(sha256(convert_to(coalesce(jsonb_agg(to_jsonb(item) ORDER BY id),'[]'::jsonb)::text,'UTF8')),'hex') FROM dojo.bricks_day item
 ) snapshot),
 'existing_access',(${existingAccess}),
 'existing_default_acl',(SELECT coalesce(jsonb_agg(to_jsonb(defaults) ORDER BY oid),'[]'::jsonb) FROM pg_default_acl defaults),
 'bricks_control',(SELECT jsonb_agg(to_jsonb(item) ORDER BY singleton) FROM automation_private.control item),
 'bricks_client',(SELECT jsonb_agg(to_jsonb(item) ORDER BY login) FROM automation_private.client item),
 'bricks_receipts',(SELECT coalesce(jsonb_agg(to_jsonb(item) ORDER BY request_id),'[]'::jsonb) FROM automation_private.receipt item),
 'bricks_roles',(SELECT jsonb_agg(to_jsonb(role) ORDER BY rolname) FROM pg_roles role WHERE rolname LIKE 'bricks_%'),
 'bricks_memberships',(SELECT jsonb_agg(to_jsonb(delegation) ORDER BY delegation.roleid,delegation.member,delegation.grantor) FROM pg_auth_members delegation WHERE delegation.roleid IN (SELECT oid FROM pg_roles WHERE rolname LIKE 'bricks_%') OR delegation.member IN (SELECT oid FROM pg_roles WHERE rolname LIKE 'bricks_%')),
 'bricks_routines',(SELECT jsonb_agg(to_jsonb(proc) ORDER BY proc.oid) FROM pg_proc proc JOIN pg_namespace namespace ON namespace.oid=proc.pronamespace WHERE namespace.nspname IN ('automation_api','automation_private')),
 'history',(SELECT jsonb_agg(to_jsonb(item) ORDER BY filename) FROM dojo.schema_migration item)
 ) AS snapshot`;
const before = `DO $snapshot$ BEGIN PERFORM set_config('cardattack.preservation',(${preservation})::text,true); END $snapshot$;\n`;
const after = `DO $preserved$ DECLARE v_after jsonb; BEGIN SELECT snapshot INTO v_after FROM (${preservation}) preserved; IF v_after IS DISTINCT FROM current_setting('cardattack.preservation')::jsonb THEN RAISE EXCEPTION 'CardAttack setup changed existing domain, Bricks or migration state'; END IF; END $preserved$;\n`;
if (process.argv[2] === "--read-only-preflight" && process.argv.length === 3) {
  console.log(JSON.stringify({ preservation, existingAccess }));
  process.exit(0);
}
if (process.argv.length !== 2)
  throw new Error("Unexpected SQL preparation arguments");
let policy = readFileSync("db/operations/109_cardattack_policy.sql", "utf8")
  .replace("__RUNTIME_PLATFORM_SQL__", routineNativePolicySql)
  .replace("__OWNER_PLATFORM_SQL__", cardattackOwnerNativePolicySql)
  .replaceAll("__PLATFORM_SHA__", native)
  .replace("__DEFINER_DEPENDENCY_SQL__", cardattackDefinerDependencySql)
  .replace("__DEFINER_SHA__", dependencies)
  .replace("__TRIGGER_POLICY_SQL__", cardattackTriggerPolicySql)
  .replace("__TRIGGER_SHA__", triggers);
const inventory = readFileSync(
  ".agents/skills/audit-homie-clan-relationships/inventory.sql",
  "utf8",
);
const inventoryObject = inventory.slice(
  inventory.indexOf("jsonb_build_object("),
  inventory.lastIndexOf(" AS inventory;"),
);
let source = readFileSync(
  "db/operations/109_cardattack_source.sql",
  "utf8",
).replace("__INVENTORY_OBJECT__", inventoryObject);
source = policy + source;
if (/__[A-Z_]+__/.test(source)) throw new Error("Unresolved SQL source");
const definitions = routinePolicies(source, "cardattack");
if (definitions.length !== 8)
  throw new Error("Expected eight CardAttack routines");
const verify = routineAssertions(source, "cardattack", 8);
const disabled = `DO $disabled$ DECLARE r name; BEGIN ${guard} ${target}
 IF cardinality(cardattack_private.issues_v1(r))<>0 THEN RAISE EXCEPTION 'application security policy mismatch: %',cardattack_private.issues_v1(r); END IF;
 IF NOT EXISTS(SELECT 1 FROM cardattack_private.control WHERE singleton AND branch_id=current_setting('neon.branch_id',true) AND NOT read_enabled AND NOT write_enabled) OR EXISTS(SELECT 1 FROM cardattack_private.client WHERE login<>r OR enabled OR can_read OR can_write) OR NOT EXISTS(SELECT 1 FROM cardattack_private.client WHERE login=r AND actor_id='3139edc3-2957-4804-aabc-814070eab5d2') OR EXISTS(SELECT 1 FROM pg_roles WHERE rolname=r AND rolcanlogin) THEN RAISE EXCEPTION 'installation must stay disabled'; END IF;
END $disabled$;\n`;
let canonical = `-- WU-1469. Owner executes this complete disabled installation, then its separate ledger.\n-- No memberships, credential, activation or Bricks changes. No managed/PUBLIC ACL rewrites.\n${transaction}${before}
DO $guard$ DECLARE v_hash text; BEGIN ${guard}
 IF current_user<>'tullyelly_admin' OR NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname=current_user AND rolcreaterole) THEN RAISE EXCEPTION 'use existing table-owning role-admin connection'; END IF;
 IF EXISTS(SELECT 1 FROM pg_namespace WHERE nspname IN ('cardattack_api','cardattack_private')) OR EXISTS(SELECT 1 FROM pg_roles WHERE rolname IN ('cardattack_routine_owner','cardattack_runtime_dev','cardattack_runtime_prod')) OR EXISTS(SELECT 1 FROM dojo.schema_migration WHERE filename LIKE '109%' OR filename LIKE '110%') THEN RAISE EXCEPTION 'CardAttack installation/history exists; inspect read-only, never replay'; END IF;
 IF NOT EXISTS(SELECT 1 FROM dojo.schema_migration WHERE filename='108_bricks_credential_bootstrap.sql' AND checksum='438ddc06c554b5c2da78ea9e09138641ddaba650b1c6432dae02dccdf8ff9770' AND status='applied' AND checksum_algorithm='sha256' AND error_message IS NULL) OR NOT EXISTS(SELECT 1 FROM dojo.schema_migration WHERE filename='098_protect_homie_tag_identity.sql' AND checksum='c7aae080b61d34d5a6e25ac861e3304153dbeb091401ec60c0f38dd46d13722d' AND status='applied') OR NOT EXISTS(SELECT 1 FROM dojo.schema_migration WHERE filename='100_validate_typed_tag_relationships.sql' AND checksum='717fb826e5787a92e24351854cfa4572c4545afbc3c46d3f17726a4dd9333b31' AND status='applied') THEN RAISE EXCEPTION 'predecessor/history mismatch'; END IF;
 SELECT hash INTO v_hash FROM (${cardattackTriggerPolicySql}) topology; IF v_hash<>'${triggers}' THEN RAISE EXCEPTION 'existing identity trigger drift'; END IF;
 IF NOT has_table_privilege(current_user,'dojo.tag_relation','INSERT WITH GRANT OPTION') OR NOT has_table_privilege(current_user,'dojo.tags','SELECT WITH GRANT OPTION') OR NOT has_table_privilege(current_user,'dojo.audit_log','INSERT WITH GRANT OPTION') THEN RAISE EXCEPTION 'missing grant authority'; END IF;
END $guard$;
CREATE ROLE cardattack_routine_owner NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
DO $runtime$ DECLARE r name; BEGIN ${target} EXECUTE format('CREATE ROLE %I NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS CONNECTION LIMIT 2',r); END $runtime$;
CREATE SCHEMA cardattack_api; CREATE SCHEMA cardattack_private;
REVOKE ALL ON SCHEMA cardattack_api,cardattack_private FROM PUBLIC;
CREATE TABLE cardattack_private.control(singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),protocol integer NOT NULL DEFAULT 1 CHECK(protocol=1),project_id text NOT NULL,branch_id text NOT NULL,read_enabled boolean NOT NULL DEFAULT false,write_enabled boolean NOT NULL DEFAULT false,revision bigint NOT NULL DEFAULT 1);
INSERT INTO cardattack_private.control(singleton,project_id,branch_id) VALUES(true,'rough-bush-94516855',current_setting('neon.branch_id',true));
CREATE TABLE cardattack_private.client(login name PRIMARY KEY,actor_id uuid NOT NULL REFERENCES auth.users(id),enabled boolean NOT NULL DEFAULT false,can_read boolean NOT NULL DEFAULT false,can_write boolean NOT NULL DEFAULT false,expires_at timestamptz NOT NULL,revision bigint NOT NULL DEFAULT 1);
INSERT INTO cardattack_private.client(login,actor_id,expires_at) SELECT CASE current_setting('neon.branch_id',true) WHEN 'br-crimson-fog-ae22ws22' THEN 'cardattack_runtime_dev' ELSE 'cardattack_runtime_prod' END,id,clock_timestamp() FROM auth.users WHERE id='3139edc3-2957-4804-aabc-814070eab5d2' AND lower(email)='giannis@tullyelly.com';
DO $actor$ BEGIN IF (SELECT count(*) FROM cardattack_private.client)<>1 THEN RAISE EXCEPTION 'owner enrollment missing'; END IF; END $actor$;
CREATE TABLE cardattack_private.receipt(request_id uuid PRIMARY KEY,operation text NOT NULL CHECK(operation='cardattack.memberships.add.v1'),actor_id uuid NOT NULL,fingerprint text NOT NULL CHECK(length(fingerprint)=64),result jsonb NOT NULL,created_at timestamptz NOT NULL DEFAULT clock_timestamp());
REVOKE ALL ON ALL TABLES IN SCHEMA cardattack_private FROM PUBLIC;
GRANT USAGE ON SCHEMA dojo,auth,cardattack_api,cardattack_private TO cardattack_routine_owner;
GRANT SELECT ON dojo.tags,dojo.tag_relation TO cardattack_routine_owner;
GRANT SELECT(id,name,tag_slug) ON dojo.homie TO cardattack_routine_owner;
GRANT SELECT(id,name,slug) ON dojo.clan TO cardattack_routine_owner;
-- Existing invoker identity guards require these three family reservation columns.
GRANT SELECT(slug,href,kind) ON dojo.unclejimmy_squad_item TO cardattack_routine_owner;
GRANT SELECT(id,email) ON auth.users TO cardattack_routine_owner;
GRANT INSERT(source_tag_id,target_tag_id,relation_type,meta) ON dojo.tag_relation TO cardattack_routine_owner;
GRANT INSERT(action,actor_user_id,feature_key,effect,request_id,meta) ON dojo.audit_log TO cardattack_routine_owner;
GRANT USAGE ON SEQUENCE dojo.tag_relation_id_seq,dojo.audit_log_id_seq TO cardattack_routine_owner;
GRANT SELECT ON cardattack_private.control,cardattack_private.client,cardattack_private.receipt TO cardattack_routine_owner;
GRANT INSERT ON cardattack_private.receipt TO cardattack_routine_owner;
GRANT UPDATE(revision) ON cardattack_private.control,cardattack_private.client TO cardattack_routine_owner;
-- As in applied Bricks 106, borrow INHERIT/SET only; self-granting ADMIN is circular.
DO $temporary$ BEGIN EXECUTE format('GRANT cardattack_routine_owner TO %I WITH INHERIT TRUE, SET TRUE GRANTED BY %I',current_user,current_user); END $temporary$;
GRANT CREATE ON SCHEMA cardattack_api,cardattack_private TO cardattack_routine_owner;
${source}
`;
for (const d of definitions) {
  const types = d.args
    ? d.args
        .split(" ")
        .map(
          (oid) =>
            (
              ({
                "19": "name",
                "16": "boolean",
                "2950": "uuid",
                "3802": "jsonb",
              }) as Record<string, string>
            )[oid],
        )
        .join(",")
    : "";
  canonical += `ALTER FUNCTION ${d.schema}.${d.name}(${types}) OWNER TO cardattack_routine_owner;\nREVOKE ALL ON FUNCTION ${d.schema}.${d.name}(${types}) FROM PUBLIC;\n`;
}
canonical += `REVOKE CREATE ON SCHEMA cardattack_api,cardattack_private FROM cardattack_routine_owner;
DO $delegation$ DECLARE r name; BEGIN ${target}
 GRANT cardattack_routine_owner TO neondb_owner WITH ADMIN TRUE, INHERIT FALSE, SET TRUE;
 EXECUTE format('GRANT %I TO neondb_owner WITH ADMIN TRUE, INHERIT FALSE, SET FALSE',r);
 EXECUTE format('GRANT CONNECT ON DATABASE tullyelly_db TO %I',r);
 EXECUTE format('GRANT USAGE ON SCHEMA cardattack_api TO %I',r);
 EXECUTE format('GRANT EXECUTE ON FUNCTION cardattack_api.health_v1(),cardattack_api.commit_check_v1(),cardattack_api.memberships_read_v1(uuid),cardattack_api.memberships_add_v1(uuid,jsonb) TO %I',r);
 IF r='cardattack_runtime_dev' THEN EXECUTE format('GRANT EXECUTE ON FUNCTION cardattack_api.development_verify_v1() TO %I',r); END IF;
 -- As in Bricks, trusted operators retain diagnostic execution only, not private writes.
 GRANT USAGE ON SCHEMA cardattack_private TO neondb_owner;
 GRANT EXECUTE ON FUNCTION cardattack_private.issues_v1(name) TO tullyelly_admin,neondb_owner;
 -- Keep temporary owner authority through every function grant, then remove only that grant.
 EXECUTE format('REVOKE cardattack_routine_owner FROM %I GRANTED BY %I',current_user,current_user);
END $delegation$;
${verify}${disabled}${after}COMMIT;\n`;
const canonicalPath = "db/migrations/109_cardattack_membership_boundary.sql";
writeFileSync(canonicalPath, canonical);
writeFileSync("db/operations/109_assertions.sql", verify + disabled);
prepare(
  canonicalPath,
  "db/operations/109_assertions.sql",
  "db/operations/109_record_applied.sql",
);
const checksum = createHash("sha256").update(canonical).digest("hex");
const enrolled = `DO $enrolled$ DECLARE r name; BEGIN ${guard} ${target}
 IF cardinality(cardattack_private.issues_v1(r))<>0 OR NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname=r AND rolcanlogin AND rolvaliduntil>clock_timestamp() AND rolvaliduntil<clock_timestamp()+interval '91 days') OR NOT EXISTS(SELECT 1 FROM cardattack_private.client WHERE login=r AND actor_id='3139edc3-2957-4804-aabc-814070eab5d2' AND enabled AND can_read AND can_write AND expires_at>clock_timestamp() AND expires_at<clock_timestamp()+interval '91 days') OR NOT EXISTS(SELECT 1 FROM cardattack_private.control WHERE singleton AND branch_id=current_setting('neon.branch_id',true) AND read_enabled AND write_enabled) THEN RAISE EXCEPTION 'enrollment mismatch'; END IF;
 IF (SELECT count(*) FROM dojo.audit_log WHERE action='cardattack.credential.bootstrap.v1' AND effect='success' AND request_id='WU-1469:credential-bootstrap:'||current_setting('neon.branch_id',true) AND meta @> jsonb_build_object('login',r,'credential_phase','temporary-only','final_credential_provisioned',false))<>1 THEN RAISE EXCEPTION 'bootstrap audit missing or conflicting'; END IF;
END $enrolled$;\n`;
const enrollment = `-- WU-1469; SEPARATE OWNER APPROVAL after disabled 109 and development proof before production.\n-- 90-day database enrollment and disposable initial password only; final reset is private in Neon.\n${transaction}${before}${verify}
DO $guard$ BEGIN ${guard}
 IF NOT EXISTS(SELECT 1 FROM dojo.schema_migration WHERE filename='109_cardattack_membership_boundary.sql' AND checksum='${checksum}' AND checksum_algorithm='sha256' AND status='applied' AND error_message IS NULL) OR EXISTS(SELECT 1 FROM dojo.schema_migration WHERE filename LIKE '110%') OR EXISTS(SELECT 1 FROM dojo.audit_log WHERE action='cardattack.credential.bootstrap.v1' AND request_id='WU-1469:credential-bootstrap:'||current_setting('neon.branch_id',true)) OR EXISTS(SELECT 1 FROM cardattack_private.receipt) OR EXISTS(SELECT 1 FROM dojo.audit_log WHERE action IN ('cardattack.memberships.add.v1','cardattack.development.verify.v1')) THEN RAISE EXCEPTION 'initial unused enrollment only; never replay'; END IF;
END $guard$;
${disabled}
DO $enroll$ DECLARE r name; v_temporary text; BEGIN ${target}
 IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname=current_user AND rolcreaterole) OR NOT EXISTS(SELECT 1 FROM pg_auth_members WHERE roleid=(SELECT oid FROM pg_roles WHERE rolname=r) AND member=(SELECT oid FROM pg_roles WHERE rolname=current_user) AND admin_option) THEN RAISE EXCEPTION 'use existing role-admin connection'; END IF;
 v_temporary:=replace(gen_random_uuid()::text||gen_random_uuid()::text,'-','');
 EXECUTE format('ALTER ROLE %I LOGIN VALID UNTIL %L PASSWORD %L',r,clock_timestamp()+interval '90 days',v_temporary);v_temporary:=NULL;
 UPDATE cardattack_private.client SET enabled=true,can_read=true,can_write=true,expires_at=clock_timestamp()+interval '90 days',revision=revision+1 WHERE login=r;
 UPDATE cardattack_private.control SET read_enabled=true,write_enabled=true,revision=revision+1 WHERE singleton;
 INSERT INTO dojo.audit_log(actor_user_id,action,feature_key,effect,request_id,meta) VALUES('3139edc3-2957-4804-aabc-814070eab5d2','cardattack.credential.bootstrap.v1','cardattack.credential.bootstrap.v1','success','WU-1469:credential-bootstrap:'||current_setting('neon.branch_id',true),jsonb_build_object('login',r,'branch_id',current_setting('neon.branch_id',true),'credential_phase','temporary-only','final_credential_provisioned',false));
END $enroll$;
${enrolled}${after}COMMIT;\n`;
writeFileSync(
  "db/migrations/110_cardattack_runtime_enrollment.sql",
  enrollment,
);
writeFileSync("db/operations/110_assertions.sql", verify + enrolled);
prepare(
  "db/migrations/110_cardattack_runtime_enrollment.sql",
  "db/operations/110_assertions.sql",
  "db/operations/110_record_applied.sql",
);
console.log(
  "Prepared disabled 109 and separately approved 110; no SQL executed.",
);
