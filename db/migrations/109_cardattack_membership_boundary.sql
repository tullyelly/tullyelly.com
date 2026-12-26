-- WU-1469. Owner executes this complete disabled installation, then its separate ledger.
-- No memberships, credential, activation or Bricks changes. No managed/PUBLIC ACL rewrites.
BEGIN;
SET LOCAL search_path=pg_catalog,pg_temp;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='120s';
SELECT pg_advisory_xact_lock(hashtextextended('cipher:schema-migrations',0));
DO $snapshot$ BEGIN PERFORM set_config('cardattack.preservation',(SELECT jsonb_build_object(
 'domain',(SELECT jsonb_object_agg(snapshot.name,snapshot.hash) FROM (
  SELECT 'homie' AS name,encode(sha256(convert_to(coalesce(jsonb_agg(to_jsonb(item) ORDER BY id),'[]'::jsonb)::text,'UTF8')),'hex') AS hash FROM dojo.homie item
  UNION ALL SELECT 'clan',encode(sha256(convert_to(coalesce(jsonb_agg(to_jsonb(item) ORDER BY id),'[]'::jsonb)::text,'UTF8')),'hex') FROM dojo.clan item
  UNION ALL SELECT 'tags',encode(sha256(convert_to(coalesce(jsonb_agg(to_jsonb(item) ORDER BY id),'[]'::jsonb)::text,'UTF8')),'hex') FROM dojo.tags item
  UNION ALL SELECT 'tag_relation',encode(sha256(convert_to(coalesce(jsonb_agg(to_jsonb(item) ORDER BY id),'[]'::jsonb)::text,'UTF8')),'hex') FROM dojo.tag_relation item
  UNION ALL SELECT 'bricks_header',encode(sha256(convert_to(coalesce(jsonb_agg(to_jsonb(item) ORDER BY id),'[]'::jsonb)::text,'UTF8')),'hex') FROM dojo.bricks_header item
  UNION ALL SELECT 'bricks_day',encode(sha256(convert_to(coalesce(jsonb_agg(to_jsonb(item) ORDER BY id),'[]'::jsonb)::text,'UTF8')),'hex') FROM dojo.bricks_day item
 ) snapshot),
 'existing_access',(WITH entries AS (
 SELECT 'schema' AS kind,namespace.oid AS object,0 AS sub,acl.grantee,acl.grantor,acl.privilege_type,acl.is_grantable FROM pg_namespace namespace CROSS JOIN LATERAL aclexplode(coalesce(namespace.nspacl,acldefault('n',namespace.nspowner))) acl WHERE namespace.nspname NOT IN ('cardattack_api','cardattack_private','pg_catalog','information_schema')
 UNION ALL SELECT 'relation',relation.oid,0,acl.grantee,acl.grantor,acl.privilege_type,acl.is_grantable FROM pg_class relation JOIN pg_namespace namespace ON namespace.oid=relation.relnamespace CROSS JOIN LATERAL aclexplode(coalesce(relation.relacl,acldefault(CASE WHEN relation.relkind='S' THEN 's'::"char" ELSE 'r'::"char" END,relation.relowner))) acl WHERE namespace.nspname NOT IN ('cardattack_api','cardattack_private','pg_catalog','information_schema') AND relation.relkind IN ('r','p','v','m','f','S')
 UNION ALL SELECT 'column',attribute.attrelid,attribute.attnum,acl.grantee,acl.grantor,acl.privilege_type,acl.is_grantable FROM pg_attribute attribute JOIN pg_class relation ON relation.oid=attribute.attrelid JOIN pg_namespace namespace ON namespace.oid=relation.relnamespace CROSS JOIN LATERAL aclexplode(attribute.attacl) acl WHERE namespace.nspname NOT IN ('cardattack_api','cardattack_private','pg_catalog','information_schema')
 UNION ALL SELECT 'function',proc.oid,0,acl.grantee,acl.grantor,acl.privilege_type,acl.is_grantable FROM pg_proc proc JOIN pg_namespace namespace ON namespace.oid=proc.pronamespace CROSS JOIN LATERAL aclexplode(coalesce(proc.proacl,acldefault('f',proc.proowner))) acl WHERE namespace.nspname NOT IN ('cardattack_api','cardattack_private','pg_catalog','information_schema')
 UNION ALL SELECT 'database',database.oid,0,acl.grantee,acl.grantor,acl.privilege_type,acl.is_grantable FROM pg_database database CROSS JOIN LATERAL aclexplode(coalesce(database.datacl,acldefault('d',database.datdba))) acl
 ) SELECT encode(sha256(convert_to(coalesce(jsonb_agg(jsonb_build_array(kind,object,sub,grantee,grantor,privilege_type,is_grantable) ORDER BY kind,object,sub,grantee,grantor,privilege_type),'[]'::jsonb)::text,'UTF8')),'hex') AS hash FROM entries WHERE grantee NOT IN (SELECT oid FROM pg_roles WHERE rolname IN ('cardattack_runtime_dev','cardattack_runtime_prod','cardattack_routine_owner'))),
 'existing_default_acl',(SELECT coalesce(jsonb_agg(to_jsonb(defaults) ORDER BY oid),'[]'::jsonb) FROM pg_default_acl defaults),
 'bricks_control',(SELECT jsonb_agg(to_jsonb(item) ORDER BY singleton) FROM automation_private.control item),
 'bricks_client',(SELECT jsonb_agg(to_jsonb(item) ORDER BY login) FROM automation_private.client item),
 'bricks_receipts',(SELECT coalesce(jsonb_agg(to_jsonb(item) ORDER BY request_id),'[]'::jsonb) FROM automation_private.receipt item),
 'bricks_roles',(SELECT jsonb_agg(to_jsonb(role) ORDER BY rolname) FROM pg_roles role WHERE rolname LIKE 'bricks_%'),
 'bricks_memberships',(SELECT jsonb_agg(to_jsonb(delegation) ORDER BY delegation.roleid,delegation.member,delegation.grantor) FROM pg_auth_members delegation WHERE delegation.roleid IN (SELECT oid FROM pg_roles WHERE rolname LIKE 'bricks_%') OR delegation.member IN (SELECT oid FROM pg_roles WHERE rolname LIKE 'bricks_%')),
 'bricks_routines',(SELECT jsonb_agg(to_jsonb(proc) ORDER BY proc.oid) FROM pg_proc proc JOIN pg_namespace namespace ON namespace.oid=proc.pronamespace WHERE namespace.nspname IN ('automation_api','automation_private')),
 'history',(SELECT jsonb_agg(to_jsonb(item) ORDER BY filename) FROM dojo.schema_migration item)
 ) AS snapshot)::text,true); END $snapshot$;

DO $guard$ DECLARE v_hash text; BEGIN IF current_database()<>'tullyelly_db' OR current_setting('neon.branch_id',true) IS NULL OR current_setting('neon.branch_id',true) NOT IN ('br-crimson-fog-ae22ws22','br-withered-snow-aea0yck6') THEN RAISE EXCEPTION 'wrong target'; END IF;
 IF current_user<>'tullyelly_admin' OR NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname=current_user AND rolcreaterole) THEN RAISE EXCEPTION 'use existing table-owning role-admin connection'; END IF;
 IF EXISTS(SELECT 1 FROM pg_namespace WHERE nspname IN ('cardattack_api','cardattack_private')) OR EXISTS(SELECT 1 FROM pg_roles WHERE rolname IN ('cardattack_routine_owner','cardattack_runtime_dev','cardattack_runtime_prod')) OR EXISTS(SELECT 1 FROM dojo.schema_migration WHERE filename LIKE '109%' OR filename LIKE '110%') THEN RAISE EXCEPTION 'CardAttack installation/history exists; inspect read-only, never replay'; END IF;
 IF NOT EXISTS(SELECT 1 FROM dojo.schema_migration WHERE filename='108_bricks_credential_bootstrap.sql' AND checksum='438ddc06c554b5c2da78ea9e09138641ddaba650b1c6432dae02dccdf8ff9770' AND status='applied' AND checksum_algorithm='sha256' AND error_message IS NULL) OR NOT EXISTS(SELECT 1 FROM dojo.schema_migration WHERE filename='098_protect_homie_tag_identity.sql' AND checksum='c7aae080b61d34d5a6e25ac861e3304153dbeb091401ec60c0f38dd46d13722d' AND status='applied') OR NOT EXISTS(SELECT 1 FROM dojo.schema_migration WHERE filename='100_validate_typed_tag_relationships.sql' AND checksum='717fb826e5787a92e24351854cfa4572c4545afbc3c46d3f17726a4dd9333b31' AND status='applied') THEN RAISE EXCEPTION 'predecessor/history mismatch'; END IF;
 SELECT hash INTO v_hash FROM (SELECT encode(sha256(convert_to(coalesce(jsonb_agg(jsonb_build_object('table',relation.relname,'name',trigger.tgname,'enabled',trigger.tgenabled,'definition',pg_get_triggerdef(trigger.oid,true)) ORDER BY relation.relname,trigger.tgname),'[]'::jsonb)::text,'UTF8')),'hex') AS hash FROM pg_trigger trigger JOIN pg_class relation ON relation.oid=trigger.tgrelid JOIN pg_namespace namespace ON namespace.oid=relation.relnamespace WHERE namespace.nspname='dojo' AND relation.relname IN ('tags','homie','clan','tag_relation') AND NOT trigger.tgisinternal) topology; IF v_hash<>'4e79d1e5cbadfc8092bc70d5c418a87aae053bccfdad4e388539f52230de4142' THEN RAISE EXCEPTION 'existing identity trigger drift'; END IF;
 IF NOT has_table_privilege(current_user,'dojo.tag_relation','INSERT WITH GRANT OPTION') OR NOT has_table_privilege(current_user,'dojo.tags','SELECT WITH GRANT OPTION') OR NOT has_table_privilege(current_user,'dojo.audit_log','INSERT WITH GRANT OPTION') THEN RAISE EXCEPTION 'missing grant authority'; END IF;
END $guard$;
CREATE ROLE cardattack_routine_owner NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
DO $runtime$ DECLARE r name; BEGIN r:=CASE current_setting('neon.branch_id',true) WHEN 'br-crimson-fog-ae22ws22' THEN 'cardattack_runtime_dev' WHEN 'br-withered-snow-aea0yck6' THEN 'cardattack_runtime_prod' END; EXECUTE format('CREATE ROLE %I NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS CONNECTION LIMIT 2',r); END $runtime$;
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
-- Offline CardAttack policy source; shared proven application privilege predicates.
CREATE FUNCTION cardattack_private.issues_v1(p_login name) RETURNS text[]
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $issues$
DECLARE
 v_issues text[]:='{}'; v_runtime_role record; v_hash text; v_owner_hash text; v_dependencies text;
 v_expected name; v_column record; v_permission text; v_allowed boolean; v_actual boolean;
BEGIN
 v_expected:=CASE current_setting('neon.branch_id',true)
  WHEN 'br-crimson-fog-ae22ws22' THEN 'cardattack_runtime_dev'
  WHEN 'br-withered-snow-aea0yck6' THEN 'cardattack_runtime_prod' END;
 IF current_database()<>'tullyelly_db' OR v_expected IS NULL OR p_login IS DISTINCT FROM v_expected THEN
  RETURN ARRAY['ENVIRONMENT_IDENTITY'];
 END IF;
 SELECT * INTO v_runtime_role FROM pg_catalog.pg_roles WHERE rolname=p_login;
 IF NOT FOUND THEN RETURN ARRAY['ROLE_MISSING']; END IF;
 IF v_runtime_role.rolsuper OR v_runtime_role.rolinherit OR v_runtime_role.rolcreatedb OR
    v_runtime_role.rolcreaterole OR v_runtime_role.rolreplication OR v_runtime_role.rolbypassrls OR
    v_runtime_role.rolconnlimit NOT BETWEEN 1 AND 2 OR
    (v_runtime_role.rolvaliduntil IS NOT NULL AND v_runtime_role.rolvaliduntil<=clock_timestamp()) THEN
  v_issues:=array_append(v_issues,'ROLE_FLAGS');
 END IF;
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_auth_members membership WHERE membership.member=v_runtime_role.oid) THEN
  v_issues:=array_append(v_issues,'ROLE_MEMBERSHIP');
 END IF;
 -- Pin incoming administration too: an unexpected ADMIN/SET grant can bypass
 -- a NOLOGIN owner even when the runtime itself has no outgoing membership.
 IF (SELECT coalesce(jsonb_agg(jsonb_build_array(pg_get_userbyid(membership.member),pg_get_userbyid(membership.grantor),membership.admin_option,membership.inherit_option,membership.set_option) ORDER BY pg_get_userbyid(membership.member),pg_get_userbyid(membership.grantor)),'[]'::jsonb)
   FROM pg_catalog.pg_auth_members membership WHERE membership.roleid=(SELECT oid FROM pg_catalog.pg_roles WHERE rolname='cardattack_routine_owner')) IS DISTINCT FROM
   '[["neondb_owner","tullyelly_admin",true,false,true],["tullyelly_admin","cloud_admin",true,false,false]]'::jsonb OR
   (SELECT coalesce(jsonb_agg(jsonb_build_array(pg_get_userbyid(membership.member),pg_get_userbyid(membership.grantor),membership.admin_option,membership.inherit_option,membership.set_option) ORDER BY pg_get_userbyid(membership.member),pg_get_userbyid(membership.grantor)),'[]'::jsonb)
   FROM pg_catalog.pg_auth_members membership WHERE membership.roleid=v_runtime_role.oid) IS DISTINCT FROM
   '[["neondb_owner","tullyelly_admin",true,false,false],["tullyelly_admin","cloud_admin",true,false,false]]'::jsonb THEN
  v_issues:=array_append(v_issues,'DELEGATION_MEMBERSHIP_DRIFT');
 END IF;
 -- Exact reviewed platform permissions, including PUBLIC; not a category exemption.
 SELECT platform.hash INTO v_hash FROM (
WITH subject AS (SELECT p_login::name AS login),
functions AS (
 SELECT jsonb_agg(jsonb_build_object(
  'schema',n.nspname,'name',p.proname,'oid',p.oid::integer,
  'args',p.proargtypes::text,'returns',p.prorettype::integer,
  'owner',pg_get_userbyid(p.proowner),'definer',p.prosecdef,
  'volatile',p.provolatile,'config',p.proconfig,
  'body',encode(sha256(convert_to(p.prosrc,'UTF8')),'hex'),
  'execute',CASE WHEN s.login IS NULL THEN EXISTS(
    SELECT 1 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl
    WHERE acl.grantee=0 AND acl.privilege_type='EXECUTE')
    ELSE has_function_privilege(s.login,p.oid,'EXECUTE') END,
  'grant',CASE WHEN s.login IS NULL THEN EXISTS(
    SELECT 1 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl
    WHERE acl.grantee=0 AND acl.privilege_type='EXECUTE' AND acl.is_grantable)
    ELSE has_function_privilege(s.login,p.oid,'EXECUTE WITH GRANT OPTION') END,
  'direct',CASE WHEN s.login IS NULL THEN '[]'::jsonb ELSE coalesce((
    SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
    FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl
    WHERE acl.grantee=(SELECT oid FROM pg_roles WHERE rolname=s.login)), '[]'::jsonb) END
 ) ORDER BY n.nspname,p.oid) AS value
 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace CROSS JOIN subject s
 WHERE n.nspname IN ('pg_catalog','information_schema')
),
databases AS (
 SELECT jsonb_agg(jsonb_build_object('name',d.datname,'owner',pg_get_userbyid(d.datdba),
  'permissions',(SELECT jsonb_agg(jsonb_build_array(privilege,
    CASE WHEN s.login IS NULL THEN EXISTS(
      SELECT 1 FROM aclexplode(coalesce(d.datacl,acldefault('d',d.datdba))) acl
      WHERE acl.grantee=0 AND acl.privilege_type=privilege)
    ELSE has_database_privilege(s.login,d.oid,privilege) END,
    CASE WHEN s.login IS NULL THEN EXISTS(
      SELECT 1 FROM aclexplode(coalesce(d.datacl,acldefault('d',d.datdba))) acl
      WHERE acl.grantee=0 AND acl.privilege_type=privilege AND acl.is_grantable)
    ELSE has_database_privilege(s.login,d.oid,privilege||' WITH GRANT OPTION') END
  ) ORDER BY privilege) FROM unnest(ARRAY['CONNECT','TEMPORARY','CREATE']) privilege),
  'direct',CASE WHEN s.login IS NULL THEN '[]'::jsonb ELSE coalesce((
    SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
    FROM aclexplode(coalesce(d.datacl,acldefault('d',d.datdba))) acl
    WHERE acl.grantee=(SELECT oid FROM pg_roles WHERE rolname=s.login)
    -- A duplicate explicit target CONNECT is part of the existing operation grant.
      AND NOT(d.datname='tullyelly_db' AND acl.privilege_type='CONNECT' AND NOT acl.is_grantable)
  ), '[]'::jsonb) END
 ) ORDER BY d.datname) AS value
 FROM pg_database d CROSS JOIN subject s WHERE d.datallowconn
),
schemas AS (
 SELECT jsonb_agg(jsonb_build_object('name',n.nspname,'owner',pg_get_userbyid(n.nspowner),
  'permissions',(SELECT jsonb_agg(jsonb_build_array(privilege,
    CASE WHEN s.login IS NULL THEN EXISTS(
      SELECT 1 FROM aclexplode(coalesce(n.nspacl,acldefault('n',n.nspowner))) acl
      WHERE acl.grantee=0 AND acl.privilege_type=privilege)
    ELSE has_schema_privilege(s.login,n.oid,privilege) END,
    CASE WHEN s.login IS NULL THEN EXISTS(
      SELECT 1 FROM aclexplode(coalesce(n.nspacl,acldefault('n',n.nspowner))) acl
      WHERE acl.grantee=0 AND acl.privilege_type=privilege AND acl.is_grantable)
    ELSE has_schema_privilege(s.login,n.oid,privilege||' WITH GRANT OPTION') END
  ) ORDER BY privilege) FROM unnest(ARRAY['USAGE','CREATE']) privilege),
  'direct',CASE WHEN s.login IS NULL THEN '[]'::jsonb ELSE coalesce((
    SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
    FROM aclexplode(coalesce(n.nspacl,acldefault('n',n.nspowner))) acl
    WHERE acl.grantee=(SELECT oid FROM pg_roles WHERE rolname=s.login)
  ), '[]'::jsonb) END
 ) ORDER BY n.nspname) AS value
 FROM pg_namespace n CROSS JOIN subject s
 WHERE n.nspname IN ('pg_catalog','information_schema','public')
),
relations AS (
 SELECT jsonb_agg(jsonb_build_object('schema',n.nspname,'name',c.relname,
  'kind',c.relkind,'owner',pg_get_userbyid(c.relowner),
  'public',coalesce((SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
    FROM aclexplode(coalesce(c.relacl,acldefault(CASE WHEN c.relkind='S' THEN 's'::"char" ELSE 'r'::"char" END,c.relowner))) acl WHERE acl.grantee=0),'[]'::jsonb),
  'direct',CASE WHEN s.login IS NULL THEN '[]'::jsonb ELSE coalesce((
    SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
    FROM aclexplode(coalesce(c.relacl,acldefault(CASE WHEN c.relkind='S' THEN 's'::"char" ELSE 'r'::"char" END,c.relowner))) acl
    WHERE acl.grantee=(SELECT oid FROM pg_roles WHERE rolname=s.login)
  ),'[]'::jsonb) END,
  'columns',coalesce((SELECT jsonb_agg(jsonb_build_array(a.attname,
    (SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable,acl.grantee=0) ORDER BY acl.privilege_type,acl.grantee)
     FROM aclexplode(a.attacl) acl WHERE acl.grantee=0 OR acl.grantee=(SELECT oid FROM pg_roles WHERE rolname=s.login))) ORDER BY a.attnum)
    FROM pg_attribute a WHERE a.attrelid=c.oid AND a.attnum>0 AND NOT a.attisdropped AND a.attacl IS NOT NULL),'[]'::jsonb)
 ) ORDER BY n.nspname,c.relname) AS value
 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace CROSS JOIN subject s
 WHERE n.nspname IN ('pg_catalog','information_schema') AND c.relkind IN ('r','p','v','m','f','S')
)
SELECT encode(sha256(convert_to(jsonb_build_object(
 'major',current_setting('server_version_num')::integer/10000,
 'functions',functions.value,'databases',databases.value,
 'schemas',schemas.value,'relations',relations.value)::text,'UTF8')),'hex') AS hash
FROM functions,databases,schemas,relations) platform;
 SELECT platform.hash INTO v_owner_hash FROM (
WITH subject AS (SELECT 'cardattack_routine_owner'::name AS login),
functions AS (
 SELECT jsonb_agg(jsonb_build_object(
  'schema',n.nspname,'name',p.proname,'oid',p.oid::integer,
  'args',p.proargtypes::text,'returns',p.prorettype::integer,
  'owner',pg_get_userbyid(p.proowner),'definer',p.prosecdef,
  'volatile',p.provolatile,'config',p.proconfig,
  'body',encode(sha256(convert_to(p.prosrc,'UTF8')),'hex'),
  'execute',CASE WHEN s.login IS NULL THEN EXISTS(
    SELECT 1 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl
    WHERE acl.grantee=0 AND acl.privilege_type='EXECUTE')
    ELSE has_function_privilege(s.login,p.oid,'EXECUTE') END,
  'grant',CASE WHEN s.login IS NULL THEN EXISTS(
    SELECT 1 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl
    WHERE acl.grantee=0 AND acl.privilege_type='EXECUTE' AND acl.is_grantable)
    ELSE has_function_privilege(s.login,p.oid,'EXECUTE WITH GRANT OPTION') END,
  'direct',CASE WHEN s.login IS NULL THEN '[]'::jsonb ELSE coalesce((
    SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
    FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl
    WHERE acl.grantee=(SELECT oid FROM pg_roles WHERE rolname=s.login)), '[]'::jsonb) END
 ) ORDER BY n.nspname,p.oid) AS value
 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace CROSS JOIN subject s
 WHERE n.nspname IN ('pg_catalog','information_schema')
),
databases AS (
 SELECT jsonb_agg(jsonb_build_object('name',d.datname,'owner',pg_get_userbyid(d.datdba),
  'permissions',(SELECT jsonb_agg(jsonb_build_array(privilege,
    CASE WHEN s.login IS NULL THEN EXISTS(
      SELECT 1 FROM aclexplode(coalesce(d.datacl,acldefault('d',d.datdba))) acl
      WHERE acl.grantee=0 AND acl.privilege_type=privilege)
    ELSE has_database_privilege(s.login,d.oid,privilege) END,
    CASE WHEN s.login IS NULL THEN EXISTS(
      SELECT 1 FROM aclexplode(coalesce(d.datacl,acldefault('d',d.datdba))) acl
      WHERE acl.grantee=0 AND acl.privilege_type=privilege AND acl.is_grantable)
    ELSE has_database_privilege(s.login,d.oid,privilege||' WITH GRANT OPTION') END
  ) ORDER BY privilege) FROM unnest(ARRAY['CONNECT','TEMPORARY','CREATE']) privilege),
  'direct',CASE WHEN s.login IS NULL THEN '[]'::jsonb ELSE coalesce((
    SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
    FROM aclexplode(coalesce(d.datacl,acldefault('d',d.datdba))) acl
    WHERE acl.grantee=(SELECT oid FROM pg_roles WHERE rolname=s.login)
    -- A duplicate explicit target CONNECT is part of the existing operation grant.
      AND NOT(d.datname='tullyelly_db' AND acl.privilege_type='CONNECT' AND NOT acl.is_grantable)
  ), '[]'::jsonb) END
 ) ORDER BY d.datname) AS value
 FROM pg_database d CROSS JOIN subject s WHERE d.datallowconn
),
schemas AS (
 SELECT jsonb_agg(jsonb_build_object('name',n.nspname,'owner',pg_get_userbyid(n.nspowner),
  'permissions',(SELECT jsonb_agg(jsonb_build_array(privilege,
    CASE WHEN s.login IS NULL THEN EXISTS(
      SELECT 1 FROM aclexplode(coalesce(n.nspacl,acldefault('n',n.nspowner))) acl
      WHERE acl.grantee=0 AND acl.privilege_type=privilege)
    ELSE has_schema_privilege(s.login,n.oid,privilege) END,
    CASE WHEN s.login IS NULL THEN EXISTS(
      SELECT 1 FROM aclexplode(coalesce(n.nspacl,acldefault('n',n.nspowner))) acl
      WHERE acl.grantee=0 AND acl.privilege_type=privilege AND acl.is_grantable)
    ELSE has_schema_privilege(s.login,n.oid,privilege||' WITH GRANT OPTION') END
  ) ORDER BY privilege) FROM unnest(ARRAY['USAGE','CREATE']) privilege),
  'direct',CASE WHEN s.login IS NULL THEN '[]'::jsonb ELSE coalesce((
    SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
    FROM aclexplode(coalesce(n.nspacl,acldefault('n',n.nspowner))) acl
    WHERE acl.grantee=(SELECT oid FROM pg_roles WHERE rolname=s.login)
  ), '[]'::jsonb) END
 ) ORDER BY n.nspname) AS value
 FROM pg_namespace n CROSS JOIN subject s
 WHERE n.nspname IN ('pg_catalog','information_schema','public')
),
relations AS (
 SELECT jsonb_agg(jsonb_build_object('schema',n.nspname,'name',c.relname,
  'kind',c.relkind,'owner',pg_get_userbyid(c.relowner),
  'public',coalesce((SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
    FROM aclexplode(coalesce(c.relacl,acldefault(CASE WHEN c.relkind='S' THEN 's'::"char" ELSE 'r'::"char" END,c.relowner))) acl WHERE acl.grantee=0),'[]'::jsonb),
  'direct',CASE WHEN s.login IS NULL THEN '[]'::jsonb ELSE coalesce((
    SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
    FROM aclexplode(coalesce(c.relacl,acldefault(CASE WHEN c.relkind='S' THEN 's'::"char" ELSE 'r'::"char" END,c.relowner))) acl
    WHERE acl.grantee=(SELECT oid FROM pg_roles WHERE rolname=s.login)
  ),'[]'::jsonb) END,
  'columns',coalesce((SELECT jsonb_agg(jsonb_build_array(a.attname,
    (SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable,acl.grantee=0) ORDER BY acl.privilege_type,acl.grantee)
     FROM aclexplode(a.attacl) acl WHERE acl.grantee=0 OR acl.grantee=(SELECT oid FROM pg_roles WHERE rolname=s.login))) ORDER BY a.attnum)
    FROM pg_attribute a WHERE a.attrelid=c.oid AND a.attnum>0 AND NOT a.attisdropped AND a.attacl IS NOT NULL),'[]'::jsonb)
 ) ORDER BY n.nspname,c.relname) AS value
 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace CROSS JOIN subject s
 WHERE n.nspname IN ('pg_catalog','information_schema') AND c.relkind IN ('r','p','v','m','f','S')
)
SELECT encode(sha256(convert_to(jsonb_build_object(
 'major',current_setting('server_version_num')::integer/10000,
 'functions',functions.value,'databases',databases.value,
 'schemas',schemas.value,'relations',relations.value)::text,'UTF8')),'hex') AS hash
FROM functions,databases,schemas,relations) platform;
 SELECT dependencies.hash INTO v_dependencies FROM (SELECT encode(sha256(convert_to(coalesce(jsonb_agg(jsonb_build_object(
 'schema',n.nspname,'name',p.proname,'oid',p.oid::integer,'args',p.proargtypes::text,
 'returns',p.prorettype::integer,'owner',pg_get_userbyid(p.proowner),'definer',p.prosecdef,
 'config',p.proconfig,'body',encode(sha256(convert_to(p.prosrc,'UTF8')),'hex'),
 'execute',has_function_privilege('cardattack_routine_owner',p.oid,'EXECUTE'),
 'direct',coalesce((SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl WHERE acl.grantee=(SELECT oid FROM pg_roles WHERE rolname='cardattack_routine_owner')),'[]'::jsonb)
 ) ORDER BY n.nspname,p.oid),'[]'::jsonb)::text,'UTF8')),'hex') AS hash
 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
 WHERE n.nspname IN ('dojo','auth')) dependencies;
 IF v_dependencies IS DISTINCT FROM '0918be939fc44c10fcf2f2ab454e78cd8672d941f8152193d80a7da22ae60286' THEN v_issues:=array_append(v_issues,'DEFINER_DEPENDENCY_DRIFT'); END IF;
 IF v_hash IS DISTINCT FROM '793a79a611960fa551d8656758b301abc72585a663c1b19162a33fe9a4a6b319' OR v_owner_hash IS DISTINCT FROM '793a79a611960fa551d8656758b301abc72585a663c1b19162a33fe9a4a6b319' THEN
  v_issues:=array_append(v_issues,'NATIVE_POLICY_DRIFT');
 END IF;
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_roles roles WHERE roles.rolname='cardattack_routine_owner' AND
   (roles.rolcanlogin OR roles.rolsuper OR roles.rolinherit OR roles.rolcreatedb OR roles.rolcreaterole OR roles.rolreplication OR roles.rolbypassrls)) OR
   EXISTS(SELECT 1 FROM pg_catalog.pg_auth_members membership JOIN pg_catalog.pg_roles roles ON roles.oid=membership.member WHERE roles.rolname='cardattack_routine_owner') THEN
  v_issues:=array_append(v_issues,'DEFINER_DRIFT');
 END IF;
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace
  CROSS JOIN LATERAL aclexplode(coalesce(proc.proacl,acldefault('f',proc.proowner))) acl
  WHERE namespace.nspname IN ('cardattack_api','cardattack_private') AND acl.grantee=0) THEN
  v_issues:=array_append(v_issues,'PUBLIC_EXECUTE');
 END IF;
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace
  WHERE namespace.nspname IN ('cardattack_api','cardattack_private') AND has_function_privilege(p_login,proc.oid,'EXECUTE WITH GRANT OPTION')) THEN
  v_issues:=array_append(v_issues,'GRANT_OPTION');
 END IF;
 -- New operation objects have no unreviewed grantees, including defaults.
 IF EXISTS(SELECT 1 FROM pg_namespace namespace CROSS JOIN LATERAL aclexplode(coalesce(namespace.nspacl,acldefault('n',namespace.nspowner))) acl WHERE namespace.nspname IN ('cardattack_api','cardattack_private') AND acl.grantee<>namespace.nspowner AND NOT(acl.grantee=(SELECT oid FROM pg_roles WHERE rolname='cardattack_routine_owner') AND acl.privilege_type='USAGE' AND NOT acl.is_grantable) AND NOT(namespace.nspname='cardattack_api' AND acl.grantee=v_runtime_role.oid AND acl.privilege_type='USAGE' AND NOT acl.is_grantable) AND NOT(namespace.nspname='cardattack_private' AND acl.grantee=(SELECT oid FROM pg_roles WHERE rolname='neondb_owner') AND acl.privilege_type='USAGE' AND NOT acl.is_grantable)) OR
 EXISTS(SELECT 1 FROM pg_proc proc JOIN pg_namespace namespace ON namespace.oid=proc.pronamespace CROSS JOIN LATERAL aclexplode(coalesce(proc.proacl,acldefault('f',proc.proowner))) acl WHERE namespace.nspname IN ('cardattack_api','cardattack_private') AND acl.grantee<>proc.proowner AND NOT(namespace.nspname='cardattack_api' AND acl.grantee=v_runtime_role.oid AND acl.privilege_type='EXECUTE' AND NOT acl.is_grantable AND (proc.proname IN ('health_v1','commit_check_v1','memberships_read_v1','memberships_add_v1') OR (p_login='cardattack_runtime_dev' AND proc.proname='development_verify_v1'))) AND NOT(namespace.nspname='cardattack_private' AND proc.proname='issues_v1' AND proc.proargtypes::text='19' AND acl.grantee IN (SELECT oid FROM pg_roles WHERE rolname IN ('tullyelly_admin','neondb_owner')) AND acl.privilege_type='EXECUTE' AND NOT acl.is_grantable)) OR
 EXISTS(SELECT 1 FROM pg_class relation JOIN pg_namespace namespace ON namespace.oid=relation.relnamespace CROSS JOIN LATERAL aclexplode(coalesce(relation.relacl,acldefault('r',relation.relowner))) acl WHERE namespace.nspname='cardattack_private' AND relation.relkind IN ('r','p') AND acl.grantee NOT IN (relation.relowner,(SELECT oid FROM pg_roles WHERE rolname='cardattack_routine_owner'))) OR
 EXISTS(SELECT 1 FROM pg_attribute attribute JOIN pg_class relation ON relation.oid=attribute.attrelid JOIN pg_namespace namespace ON namespace.oid=relation.relnamespace CROSS JOIN LATERAL aclexplode(attribute.attacl) acl WHERE namespace.nspname='cardattack_private' AND acl.grantee NOT IN (relation.relowner,(SELECT oid FROM pg_roles WHERE rolname='cardattack_routine_owner'))) THEN
  v_issues:=array_append(v_issues,'OPERATION_ACL_DRIFT');
 END IF;
 -- Catch explicit authority on every other object class (parameters, foreign
 -- servers, types, defaults, tablespaces, etc.), not only table/function grants.
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_shdepend dependency JOIN pg_catalog.pg_roles principal ON principal.oid=dependency.refobjid
  WHERE dependency.refclassid='pg_catalog.pg_authid'::regclass AND principal.rolname IN (p_login,'cardattack_routine_owner') AND dependency.deptype IN ('a','o','i') AND NOT (
   (dependency.classid='pg_catalog.pg_database'::regclass AND dependency.objid=(SELECT oid FROM pg_catalog.pg_database WHERE datname=current_database()) AND dependency.deptype='a') OR
   (dependency.dbid=(SELECT oid FROM pg_catalog.pg_database WHERE datname=current_database()) AND (
    (dependency.classid='pg_catalog.pg_namespace'::regclass AND dependency.deptype='a' AND dependency.objid IN (SELECT oid FROM pg_catalog.pg_namespace WHERE
      (principal.rolname=p_login AND nspname='cardattack_api') OR (principal.rolname='cardattack_routine_owner' AND nspname IN ('dojo','auth','cardattack_api','cardattack_private')))) OR
    (dependency.classid='pg_catalog.pg_proc'::regclass AND dependency.objid IN (SELECT proc.oid FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace WHERE
      (principal.rolname='cardattack_routine_owner' AND namespace.nspname IN ('cardattack_api','cardattack_private') AND dependency.deptype='o') OR
      (principal.rolname=p_login AND dependency.deptype='a' AND namespace.nspname='cardattack_api' AND (proc.oid IN ('cardattack_api.health_v1()'::regprocedure,'cardattack_api.commit_check_v1()'::regprocedure,'cardattack_api.memberships_read_v1(uuid)'::regprocedure,'cardattack_api.memberships_add_v1(uuid,jsonb)'::regprocedure) OR (p_login='cardattack_runtime_dev' AND proc.oid='cardattack_api.development_verify_v1()'::regprocedure))))) OR
    (principal.rolname='cardattack_routine_owner' AND dependency.classid='pg_catalog.pg_class'::regclass AND dependency.deptype='a' AND dependency.objid IN (SELECT relation.oid FROM pg_catalog.pg_class relation JOIN pg_catalog.pg_namespace namespace ON namespace.oid=relation.relnamespace WHERE
      (namespace.nspname='dojo' AND relation.relname IN ('tags','homie','clan','tag_relation','unclejimmy_squad_item','audit_log','tag_relation_id_seq','audit_log_id_seq')) OR
      (namespace.nspname='auth' AND relation.relname='users') OR (namespace.nspname='cardattack_private' AND relation.relname IN ('control','client','receipt')))))
   ))) THEN v_issues:=array_append(v_issues,'OBJECT_AUTHORITY_DRIFT'); END IF;
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_parameter_acl parameter CROSS JOIN LATERAL aclexplode(parameter.paracl) acl WHERE acl.grantee=0 OR acl.grantee IN (SELECT oid FROM pg_catalog.pg_roles WHERE rolname IN (p_login,'cardattack_routine_owner'))) OR
    EXISTS(SELECT 1 FROM pg_catalog.pg_foreign_server server WHERE has_server_privilege(p_login,server.oid,'USAGE') OR has_server_privilege('cardattack_routine_owner',server.oid,'USAGE')) THEN
  v_issues:=array_append(v_issues,'UNRELATED_SERVER_AUTHORITY');
 END IF;
 -- Only this backend temporary namespace has implicit CREATE from the already
 -- fingerprinted TEMP capability; explicit grants/owned objects still fail below.
 -- Public native schemas are fingerprinted above. Application and other schemas
 -- are individually checked, including otherwise-unusable CREATE grants.
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_namespace namespace WHERE namespace.nspname NOT IN ('pg_catalog','information_schema','public') AND namespace.oid<>pg_catalog.pg_my_temp_schema()
  AND
  (has_schema_privilege(p_login,namespace.oid,'CREATE') OR
   (namespace.nspname<>'cardattack_api' AND has_schema_privilege(p_login,namespace.oid,'USAGE')) OR
   has_schema_privilege('cardattack_routine_owner',namespace.oid,'CREATE') OR
   (namespace.nspname NOT IN ('dojo','auth','cardattack_api','cardattack_private') AND has_schema_privilege('cardattack_routine_owner',namespace.oid,'USAGE')))) THEN
  v_issues:=array_append(v_issues,'SCHEMA_ACCESS');
 END IF;
 IF NOT has_schema_privilege(p_login,'cardattack_api','USAGE') THEN v_issues:=array_append(v_issues,'API_USAGE_MISSING'); END IF;
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_class relation JOIN pg_catalog.pg_namespace namespace ON namespace.oid=relation.relnamespace
  WHERE namespace.nspname NOT IN ('pg_catalog','information_schema')
  AND CASE WHEN relation.relkind IN ('r','p','v','m','f') THEN
   has_table_privilege(p_login,relation.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER,MAINTAIN') OR
   has_any_column_privilege(p_login,relation.oid,'SELECT,INSERT,UPDATE,REFERENCES') ELSE false END) THEN
  v_issues:=array_append(v_issues,'DIRECT_TABLE_ACCESS');
 END IF;
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_class relation JOIN pg_catalog.pg_namespace namespace ON namespace.oid=relation.relnamespace
  WHERE namespace.nspname NOT IN ('pg_catalog','information_schema')
  AND CASE WHEN relation.relkind='S' THEN has_sequence_privilege(p_login,relation.oid,'USAGE,SELECT,UPDATE') ELSE false END) THEN
  v_issues:=array_append(v_issues,'DIRECT_SEQUENCE_ACCESS');
 END IF;
 -- Check every effective definer column privilege, rather than allowing whole
 -- classes of tables or arbitrary new fields in auth/audit.
 FOR v_column IN SELECT namespace.nspname AS schema_name,relation.relname AS table_name,relation.oid AS table_oid,attribute.attnum,attribute.attname
  FROM pg_catalog.pg_class relation JOIN pg_catalog.pg_namespace namespace ON namespace.oid=relation.relnamespace
  JOIN pg_catalog.pg_attribute attribute ON attribute.attrelid=relation.oid
  WHERE namespace.nspname NOT IN ('pg_catalog','information_schema')
    AND relation.relkind IN ('r','p','v','m','f') AND attribute.attnum>0 AND NOT attribute.attisdropped LOOP
  FOREACH v_permission IN ARRAY ARRAY['SELECT','INSERT','UPDATE','REFERENCES'] LOOP
   v_allowed:=CASE v_permission
    WHEN 'SELECT' THEN (v_column.schema_name='dojo' AND v_column.table_name IN ('tags','tag_relation')) OR
     (v_column.schema_name='dojo' AND v_column.table_name='homie' AND v_column.attname IN ('id','name','tag_slug')) OR
     (v_column.schema_name='dojo' AND v_column.table_name='clan' AND v_column.attname IN ('id','name','slug')) OR
     (v_column.schema_name='dojo' AND v_column.table_name='unclejimmy_squad_item' AND v_column.attname IN ('slug','href','kind')) OR
     (v_column.schema_name='cardattack_private' AND v_column.table_name IN ('control','client','receipt')) OR
     (v_column.schema_name='auth' AND v_column.table_name='users' AND v_column.attname IN ('id','email'))
    WHEN 'INSERT' THEN (v_column.schema_name='dojo' AND v_column.table_name='tag_relation' AND v_column.attname IN ('source_tag_id','target_tag_id','relation_type','meta')) OR
     (v_column.schema_name='dojo' AND v_column.table_name='audit_log' AND v_column.attname IN ('action','actor_user_id','feature_key','effect','request_id','meta')) OR
     (v_column.schema_name='cardattack_private' AND v_column.table_name='receipt')
    WHEN 'UPDATE' THEN (v_column.schema_name='cardattack_private' AND v_column.table_name IN ('control','client') AND v_column.attname='revision')
    ELSE false END;
   v_actual:=has_column_privilege('cardattack_routine_owner',v_column.table_oid,v_column.attnum,v_permission);
   IF v_actual IS DISTINCT FROM v_allowed OR has_column_privilege('cardattack_routine_owner',v_column.table_oid,v_column.attnum,v_permission||' WITH GRANT OPTION') THEN
    v_issues:=array_append(v_issues,'DEFINER_COLUMN_DRIFT'); EXIT;
   END IF;
  END LOOP;
  IF 'DEFINER_COLUMN_DRIFT'=ANY(v_issues) THEN EXIT; END IF;
 END LOOP;
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_class relation JOIN pg_catalog.pg_namespace namespace ON namespace.oid=relation.relnamespace
  WHERE namespace.nspname NOT IN ('pg_catalog','information_schema')
  AND CASE WHEN relation.relkind IN ('r','p','v','m','f') THEN
   has_table_privilege('cardattack_routine_owner',relation.oid,'DELETE,TRUNCATE,TRIGGER,REFERENCES,MAINTAIN') OR pg_get_userbyid(relation.relowner)='cardattack_routine_owner'
   WHEN relation.relkind='S' THEN
    has_sequence_privilege('cardattack_routine_owner',relation.oid,'SELECT,UPDATE') OR
    (has_sequence_privilege('cardattack_routine_owner',relation.oid,'USAGE') IS DISTINCT FROM
      (namespace.nspname='dojo' AND relation.relname IN ('tag_relation_id_seq','audit_log_id_seq'))) OR
    has_sequence_privilege('cardattack_routine_owner',relation.oid,'USAGE WITH GRANT OPTION') ELSE false END) THEN
  v_issues:=array_append(v_issues,'DEFINER_TABLE_DRIFT');
 END IF;
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace
  WHERE namespace.nspname NOT IN ('pg_catalog','information_schema') AND (
    (has_schema_privilege(p_login,namespace.oid,'USAGE') AND has_function_privilege(p_login,proc.oid,'EXECUTE') AND NOT(namespace.nspname='cardattack_api' AND
      (proc.oid IN ('cardattack_api.health_v1()'::regprocedure,'cardattack_api.commit_check_v1()'::regprocedure,
       'cardattack_api.memberships_read_v1(uuid)'::regprocedure,'cardattack_api.memberships_add_v1(uuid,jsonb)'::regprocedure) OR
       (p_login='cardattack_runtime_dev' AND proc.oid='cardattack_api.development_verify_v1()'::regprocedure)))) OR
    (has_schema_privilege('cardattack_routine_owner',namespace.oid,'USAGE') AND has_function_privilege('cardattack_routine_owner',proc.oid,'EXECUTE') AND namespace.nspname NOT IN ('cardattack_api','cardattack_private') AND NOT(namespace.nspname IN ('dojo','auth') AND EXISTS(SELECT 1 FROM aclexplode(coalesce(proc.proacl,acldefault('f',proc.proowner))) acl WHERE acl.grantee=0 AND acl.privilege_type='EXECUTE') AND (NOT proc.prosecdef OR proc.prorettype=2279))))) THEN
  v_issues:=array_append(v_issues,'OTHER_CALLABLE_ROUTINES');
 END IF;
 SELECT topology.hash INTO v_hash FROM (SELECT encode(sha256(convert_to(coalesce(jsonb_agg(jsonb_build_object('table',relation.relname,'name',trigger.tgname,'enabled',trigger.tgenabled,'definition',pg_get_triggerdef(trigger.oid,true)) ORDER BY relation.relname,trigger.tgname),'[]'::jsonb)::text,'UTF8')),'hex') AS hash FROM pg_trigger trigger JOIN pg_class relation ON relation.oid=trigger.tgrelid JOIN pg_namespace namespace ON namespace.oid=relation.relnamespace WHERE namespace.nspname='dojo' AND relation.relname IN ('tags','homie','clan','tag_relation') AND NOT trigger.tgisinternal) topology;
 IF v_hash IS DISTINCT FROM '4e79d1e5cbadfc8092bc70d5c418a87aae053bccfdad4e388539f52230de4142' THEN v_issues:=array_append(v_issues,'TRIGGER_DRIFT'); END IF;
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_class relation JOIN pg_catalog.pg_namespace namespace ON namespace.oid=relation.relnamespace WHERE ((namespace.nspname='dojo' AND relation.relname IN ('tags','homie','clan','tag_relation','unclejimmy_squad_item')) OR namespace.nspname='cardattack_private' OR (namespace.nspname='auth' AND relation.relname='users')) AND (relation.relrowsecurity OR relation.relforcerowsecurity)) THEN v_issues:=array_append(v_issues,'RLS_CHANGED'); END IF;
 RETURN v_issues;
END $issues$;
-- Offline source only. James executes the generated canonical and ledger files.
CREATE FUNCTION cardattack_private.valid_claim_v1(p_claim jsonb) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $claim$
DECLARE v_key text; v_date date;
BEGIN
 IF jsonb_typeof(p_claim) IS DISTINCT FROM 'object' OR EXISTS(SELECT 1 FROM jsonb_object_keys(p_claim) AS keys(key) WHERE keys.key NOT IN ('homieId','name','slug','clanId','clanName','clanSlug','sourceTagId','targetTagId','basis','scope','reviewedOn','evidenceUrl','participation','evidenceLocation','continuity','characterIdentity')) THEN RETURN false; END IF;
 FOREACH v_key IN ARRAY ARRAY['homieId','clanId','sourceTagId','targetTagId'] LOOP
  IF jsonb_typeof(p_claim->v_key) IS DISTINCT FROM 'number' OR (p_claim->>v_key)::numeric NOT BETWEEN 1 AND 9007199254740991 OR (p_claim->>v_key)::numeric<>trunc((p_claim->>v_key)::numeric) THEN RETURN false; END IF;
 END LOOP;
 FOREACH v_key IN ARRAY ARRAY['name','slug','clanName','clanSlug','reviewedOn','evidenceUrl','participation','basis','scope'] LOOP
  IF jsonb_typeof(p_claim->v_key) IS DISTINCT FROM 'string' OR length(btrim(p_claim->>v_key)) NOT BETWEEN 1 AND 2000 OR (p_claim->>v_key)~'[[:cntrl:]]' THEN RETURN false; END IF;
 END LOOP;
 IF length(p_claim->>'slug')>150 OR length(p_claim->>'clanSlug')>150 OR (p_claim->>'reviewedOn') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' OR (p_claim->>'evidenceUrl') !~ '^https://[^/@[:space:]]+(/[^[:space:]]*)?$' THEN RETURN false; END IF;
 v_date:=(p_claim->>'reviewedOn')::date;
 IF to_char(v_date,'YYYY-MM-DD')<>p_claim->>'reviewedOn' OR v_date>current_date OR v_date<current_date-90 THEN RETURN false; END IF;
 IF p_claim ? 'evidenceLocation' AND (jsonb_typeof(p_claim->'evidenceLocation') IS DISTINCT FROM 'string' OR length(btrim(p_claim->>'evidenceLocation')) NOT BETWEEN 1 AND 2000 OR (p_claim->>'evidenceLocation')~'[[:cntrl:]]') THEN RETURN false; END IF;
 IF p_claim->>'basis'='played_for' THEN
  RETURN p_claim->>'scope' IN ('college','professional') AND NOT(p_claim ? 'continuity' OR p_claim ? 'characterIdentity');
 ELSIF p_claim->>'basis'='fictional_team_member' AND p_claim->>'scope'='comics' THEN
  FOREACH v_key IN ARRAY ARRAY['continuity','characterIdentity'] LOOP
   IF jsonb_typeof(p_claim->v_key) IS DISTINCT FROM 'string' OR length(btrim(p_claim->>v_key)) NOT BETWEEN 1 AND 2000 OR (p_claim->>v_key)~'[[:cntrl:]]' THEN RETURN false; END IF;
  END LOOP;
  RETURN true;
 END IF;
 RETURN false;
EXCEPTION WHEN data_exception THEN RETURN false;
END $claim$;

CREATE FUNCTION cardattack_private.authorize_v1(p_write boolean) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $authorize$
DECLARE v_client cardattack_private.client; v_control cardattack_private.control; v_actor uuid; v_expected name;
BEGIN
 v_expected:=CASE current_setting('neon.branch_id',true) WHEN 'br-crimson-fog-ae22ws22' THEN 'cardattack_runtime_dev' WHEN 'br-withered-snow-aea0yck6' THEN 'cardattack_runtime_prod' END;
 IF p_write THEN
  SELECT * INTO v_control FROM cardattack_private.control WHERE singleton FOR SHARE;
  SELECT * INTO v_client FROM cardattack_private.client WHERE login=session_user FOR SHARE;
 ELSE
  SELECT * INTO v_control FROM cardattack_private.control WHERE singleton;
  SELECT * INTO v_client FROM cardattack_private.client WHERE login=session_user;
 END IF;
 IF v_expected IS NULL OR session_user IS DISTINCT FROM v_expected OR current_database()<>'tullyelly_db' OR v_control.branch_id IS DISTINCT FROM current_setting('neon.branch_id',true) OR v_control.project_id IS DISTINCT FROM 'rough-bush-94516855' THEN RAISE EXCEPTION 'WRONG_TARGET'; END IF;
 IF v_client.login IS NULL OR v_client.enabled IS DISTINCT FROM true OR v_client.can_read IS DISTINCT FROM true OR v_control.read_enabled IS DISTINCT FROM true OR v_client.expires_at IS NULL OR v_client.expires_at<=clock_timestamp() OR (p_write AND (v_control.write_enabled IS DISTINCT FROM true OR v_client.can_write IS DISTINCT FROM true)) THEN RAISE EXCEPTION 'NOT_AUTHORIZED'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname=session_user AND rolcanlogin AND rolvaliduntil>clock_timestamp()) THEN RAISE EXCEPTION 'LOGIN_REVOKED'; END IF;
 SELECT id INTO v_actor FROM auth.users WHERE id=v_client.actor_id AND lower(email)='giannis@tullyelly.com';
 IF v_actor IS NULL THEN RAISE EXCEPTION 'OWNER_REVOKED'; END IF;
 IF cardinality(cardattack_private.issues_v1(session_user))<>0 THEN RAISE EXCEPTION 'PRIVILEGE_DRIFT'; END IF;
 RETURN v_actor;
END $authorize$;

CREATE FUNCTION cardattack_api.health_v1() RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $health$
DECLARE v_control cardattack_private.control; v_client cardattack_private.client;
BEGIN
 SELECT * INTO v_control FROM cardattack_private.control WHERE singleton;
 SELECT * INTO v_client FROM cardattack_private.client WHERE login=session_user;
 RETURN jsonb_build_object('version',1,'database',current_database(),'branch',current_setting('neon.branch_id',true),'project',v_control.project_id,'login',session_user,'actor',v_client.actor_id,'clientEnabled',coalesce(v_client.enabled,false),'expiresAt',v_client.expires_at,'readEnabled',v_control.read_enabled AND coalesce(v_client.can_read,false),'writeEnabled',v_control.write_enabled AND coalesce(v_client.can_write,false),'revision',v_control.revision,'clientRevision',v_client.revision,'issues',cardattack_private.issues_v1(session_user));
END $health$;

CREATE FUNCTION cardattack_api.commit_check_v1() RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $commit$
BEGIN PERFORM cardattack_private.authorize_v1(true); RETURN jsonb_build_object('ok',true); END $commit$;

CREATE FUNCTION cardattack_api.memberships_read_v1(p_request uuid DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $read$
DECLARE v_actor uuid; v_receipt jsonb; v_pairs jsonb;
BEGIN
 v_actor:=cardattack_private.authorize_v1(false);
 IF p_request IS NULL THEN
  RETURN jsonb_build_object('inventory',jsonb_build_object(
  'database', current_database(), 'branchId',current_setting('neon.branch_id',true), 'observedAt', statement_timestamp(),
  'homies', (SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name,'slug',tag_slug) ORDER BY id),'[]') FROM dojo.homie),
  'clans', (SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name,'slug',slug) ORDER BY id),'[]') FROM dojo.clan),
  'tags', (SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'slug',slug,'display_name',display_name,'href',href,'href_kind',href_kind,'meta',meta) ORDER BY id),'[]') FROM dojo.tags),
  'edges', (SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'source',source_tag_id,'target',target_tag_id,'type',relation_type,'meta',meta) ORDER BY id),'[]') FROM dojo.tag_relation)
));
 END IF;
 SELECT result INTO v_receipt FROM cardattack_private.receipt WHERE request_id=p_request AND actor_id=v_actor AND operation='cardattack.memberships.add.v1';
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',relation.id::text,'sourceTagId',relation.source_tag_id,'targetTagId',relation.target_tag_id,'type',relation.relation_type,'meta',relation.meta) ORDER BY relation.id),'[]'::jsonb) INTO v_pairs FROM dojo.tag_relation relation WHERE relation.id IN (SELECT (pair->>'id')::bigint FROM jsonb_array_elements(v_receipt->'pairs') pair);
 RETURN jsonb_build_object('receipt',v_receipt,'pairs',v_pairs);
END $read$;

CREATE FUNCTION cardattack_api.memberships_add_v1(p_request uuid,p_input jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $add$
DECLARE v_actor uuid; v_fp text; v_saved cardattack_private.receipt; v_claim jsonb; v_source dojo.tags; v_target dojo.tags; v_pairs jsonb; v_added bigint; v_result jsonb; v_code text;
BEGIN
 BEGIN
  v_actor:=cardattack_private.authorize_v1(true);
  IF current_setting('transaction_isolation')<>'read committed' THEN RAISE EXCEPTION 'READ_COMMITTED_REQUIRED'; END IF;
  IF p_request IS NULL OR jsonb_typeof(p_input) IS DISTINCT FROM 'object' OR (SELECT count(*) FROM jsonb_object_keys(p_input))<>1 OR jsonb_typeof(p_input->'memberships') IS DISTINCT FROM 'array' OR jsonb_array_length(p_input->'memberships') NOT BETWEEN 1 AND 20 THEN RAISE EXCEPTION 'INVALID_INPUT'; END IF;
  v_fp:=encode(sha256(convert_to(p_input::text,'UTF8')),'hex');
  PERFORM pg_advisory_xact_lock(hashtextextended('automation:cardattack:request:'||p_request::text,0));
  SELECT * INTO v_saved FROM cardattack_private.receipt WHERE request_id=p_request;
  IF FOUND THEN
   IF v_saved.actor_id<>v_actor OR v_saved.operation<>'cardattack.memberships.add.v1' OR v_saved.fingerprint<>v_fp THEN RAISE EXCEPTION 'REQUEST_ID_CONFLICT'; END IF;
   RETURN v_saved.result;
  END IF;
  IF EXISTS(SELECT 1 FROM jsonb_array_elements(p_input->'memberships') claim WHERE NOT cardattack_private.valid_claim_v1(claim)) OR (SELECT count(*) FROM jsonb_array_elements(p_input->'memberships'))<>(SELECT count(DISTINCT ((claim->>'sourceTagId')::integer,(claim->>'targetTagId')::integer)) FROM jsonb_array_elements(p_input->'memberships') claim) THEN RAISE EXCEPTION 'UNSUPPORTED_EVIDENCE'; END IF;
  -- Reuse 098/100's identity lock before the first identity read. All their
  -- volatile SPI reads and identity writes share this READ COMMITTED boundary.
  PERFORM pg_advisory_xact_lock(hashtextextended('cipher:homie-tag-identity',0));
  FOR v_claim IN SELECT value FROM jsonb_array_elements(p_input->'memberships') LOOP
   SELECT * INTO v_source FROM dojo.tags WHERE id=(v_claim->>'sourceTagId')::integer;
   SELECT * INTO v_target FROM dojo.tags WHERE id=(v_claim->>'targetTagId')::integer;
   IF v_source.id IS NULL OR v_target.id IS NULL OR v_source.id=v_target.id OR v_source.slug IS DISTINCT FROM v_claim->>'slug' OR v_target.slug IS DISTINCT FROM v_claim->>'clanSlug' OR
      NOT EXISTS(SELECT 1 FROM dojo.homie WHERE id=(v_claim->>'homieId')::bigint AND name=v_claim->>'name' AND tag_slug=v_source.slug AND lower(btrim(name))<>'backfill') OR
      (SELECT count(*) FROM dojo.homie WHERE tag_slug=v_source.slug)<>1 OR
      NOT EXISTS(SELECT 1 FROM dojo.clan WHERE id=(v_claim->>'clanId')::bigint AND name=v_claim->>'clanName' AND slug=v_target.slug) OR
      (SELECT count(*) FROM dojo.clan WHERE slug=v_target.slug)<>1 OR EXISTS(SELECT 1 FROM dojo.clan WHERE slug=v_source.slug) THEN RAISE EXCEPTION 'STALE_OR_AMBIGUOUS_IDENTITY'; END IF;
   IF v_source.href IS DISTINCT FROM '/cardattack/homies/'||v_source.slug OR v_source.href_kind IS DISTINCT FROM 'homie' OR v_source.meta#>>'{identity,kind}' IS DISTINCT FROM 'person' OR v_source.meta#>>'{identity,contexts,cardattack,role}' IS DISTINCT FROM 'homie' OR v_source.meta#>>'{identity,contexts,cardattack,href}' IS DISTINCT FROM v_source.href OR
      v_target.href IS DISTINCT FROM '/cardattack/clans/'||v_target.slug OR v_target.href_kind IS DISTINCT FROM 'clan' OR v_target.meta#>>'{identity,kind}' IS DISTINCT FROM 'group' OR v_target.meta#>>'{identity,contexts,cardattack,role}' IS DISTINCT FROM 'clan' OR v_target.meta#>>'{identity,contexts,cardattack,href}' IS DISTINCT FROM v_target.href OR
      (v_source.meta#>>'{homie_sync,retired}')::boolean IS TRUE OR (v_source.meta#>>'{homie_sync,homie_id}' IS NOT NULL AND v_source.meta#>>'{homie_sync,homie_id}' IS DISTINCT FROM v_claim->>'homieId') OR
      dojo.homie_tag_reserved_reason(v_source.id) IS NOT NULL OR dojo.homie_tag_reserved_reason(v_target.id) IS NOT NULL OR dojo.canonical_tag_id(v_source.id)<>v_source.id OR dojo.canonical_tag_id(v_target.id)<>v_target.id THEN RAISE EXCEPTION 'STALE_OR_AMBIGUOUS_IDENTITY'; END IF;
  END LOOP;
  -- One insert statement retains the existing global statement guards once per
  -- batch. No updates, deletes, synchronization or metadata replacement.
  WITH inserted AS (
   INSERT INTO dojo.tag_relation(source_tag_id,target_tag_id,relation_type,meta)
   SELECT (claim->>'sourceTagId')::integer,(claim->>'targetTagId')::integer,'member_of',jsonb_strip_nulls(jsonb_build_object('membership_basis',claim->>'basis','affiliation_scope',claim->>'scope','evidence_url',claim->>'evidenceUrl','reviewed_on',claim->>'reviewedOn','participation',claim->>'participation','evidence_location',claim->>'evidenceLocation','continuity',claim->>'continuity','character_identity',claim->>'characterIdentity','automation_operation','cardattack.memberships.add.v1','automation_request',p_request))
   FROM jsonb_array_elements(p_input->'memberships') claim
   ON CONFLICT(source_tag_id,relation_type,target_tag_id) DO NOTHING RETURNING id
  ) SELECT count(*) INTO v_added FROM inserted;
  SELECT jsonb_agg(jsonb_build_object('id',relation.id::text,'sourceTagId',relation.source_tag_id,'targetTagId',relation.target_tag_id,'type',relation.relation_type,'meta',relation.meta) ORDER BY relation.id) INTO v_pairs
   FROM dojo.tag_relation relation JOIN jsonb_array_elements(p_input->'memberships') claim ON relation.source_tag_id=(claim->>'sourceTagId')::integer AND relation.target_tag_id=(claim->>'targetTagId')::integer AND relation.relation_type='member_of';
  IF jsonb_array_length(v_pairs) IS DISTINCT FROM jsonb_array_length(p_input->'memberships') THEN RAISE EXCEPTION 'RELATIONSHIP_READBACK_FAILED'; END IF;
  PERFORM cardattack_private.authorize_v1(true);
  v_result:=jsonb_build_object('ok',true,'version',1,'requestId',p_request,'fingerprint',v_fp,'added',v_added,'existing',jsonb_array_length(v_pairs)-v_added,'pairs',v_pairs);
  INSERT INTO cardattack_private.receipt(request_id,operation,actor_id,fingerprint,result) VALUES(p_request,'cardattack.memberships.add.v1',v_actor,v_fp,v_result);
  INSERT INTO dojo.audit_log(actor_user_id,action,feature_key,request_id,effect,meta) VALUES(v_actor,'cardattack.memberships.add.v1','cardattack.memberships.add.v1',p_request::text,'success',jsonb_build_object('login',session_user,'added',v_added,'existing',jsonb_array_length(v_pairs)-v_added,'relation_ids',(SELECT jsonb_agg(pair->>'id') FROM jsonb_array_elements(v_pairs) pair)));
  RETURN v_result;
 EXCEPTION WHEN OTHERS THEN
  v_code:=CASE WHEN SQLERRM IN ('WRONG_TARGET','NOT_AUTHORIZED','OWNER_REVOKED','PRIVILEGE_DRIFT','LOGIN_REVOKED','READ_COMMITTED_REQUIRED','INVALID_INPUT','UNSUPPORTED_EVIDENCE','REQUEST_ID_CONFLICT','STALE_OR_AMBIGUOUS_IDENTITY','RELATIONSHIP_READBACK_FAILED') THEN SQLERRM WHEN SQLSTATE LIKE '22%' THEN 'INVALID_INPUT' ELSE 'SAVE_FAILED' END;
 END;
 INSERT INTO dojo.audit_log(actor_user_id,action,feature_key,request_id,effect,meta) VALUES(v_actor,'cardattack.memberships.add.v1','cardattack.memberships.add.v1',p_request::text,'error',jsonb_build_object('login',session_user,'code',v_code));
 RETURN jsonb_build_object('ok',false,'error',v_code);
END $add$;

CREATE FUNCTION cardattack_api.development_verify_v1() RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $proof$
DECLARE v_input jsonb; v_first jsonb; v_replay jsonb; v_conflict jsonb; v_stale jsonb; v_before text; v_after text; v_proof jsonb;
BEGIN
 IF current_setting('neon.branch_id',true)<>'br-crimson-fog-ae22ws22' OR session_user<>'cardattack_runtime_dev' THEN RAISE EXCEPTION 'DEVELOPMENT_ONLY'; END IF;
 PERFORM cardattack_private.authorize_v1(true);
 PERFORM pg_advisory_xact_lock(hashtextextended('cipher:homie-tag-identity',0));
 IF EXISTS(SELECT 1 FROM dojo.tag_relation WHERE source_tag_id=83 AND target_tag_id=676 AND relation_type='member_of') OR EXISTS(SELECT 1 FROM cardattack_private.receipt WHERE request_id IN ('14690000-0000-4000-8000-000000000001','14690000-0000-4000-8000-000000000002')) THEN RAISE EXCEPTION 'DEVELOPMENT_FIXTURE_OCCUPIED'; END IF;
 SELECT encode(sha256(convert_to(coalesce(jsonb_agg(to_jsonb(relation) ORDER BY id),'[]'::jsonb)::text,'UTF8')),'hex') INTO v_before FROM dojo.tag_relation relation;
 v_input:=jsonb_build_object('memberships',jsonb_build_array(jsonb_build_object('homieId',104,'name','Chris Webber','slug','timeout','clanId',56,'clanName','Sacramento Kings','clanSlug','light-the-beam','sourceTagId',83,'targetTagId',676,'basis','played_for','scope','professional','reviewedOn',to_char(current_date,'YYYY-MM-DD'),'evidenceUrl','https://www.nba.com/news/chris-webber-players-only-nba-tv-tnt','participation','NBA playing history describes six-plus seasons with Sacramento')));
 BEGIN
  v_first:=cardattack_api.memberships_add_v1('14690000-0000-4000-8000-000000000001',v_input);
  v_replay:=cardattack_api.memberships_add_v1('14690000-0000-4000-8000-000000000001',v_input);
  IF v_first->>'ok'<>'true' OR v_first->>'added'<>'1' OR v_first<>v_replay THEN RAISE EXCEPTION 'PROBE_FAILED'; END IF;
  v_conflict:=cardattack_api.memberships_add_v1('14690000-0000-4000-8000-000000000001',jsonb_set(v_input,'{memberships,0,participation}','"different"'));
  IF v_conflict->>'error'<>'REQUEST_ID_CONFLICT' THEN RAISE EXCEPTION 'PROBE_FAILED'; END IF;
  v_stale:=cardattack_api.memberships_add_v1('14690000-0000-4000-8000-000000000002',jsonb_set(v_input,'{memberships,0,slug}','"changed"'));
  IF v_stale->>'error'<>'STALE_OR_AMBIGUOUS_IDENTITY' THEN RAISE EXCEPTION 'PROBE_FAILED'; END IF;
  RAISE EXCEPTION 'PROBE_ROLLBACK';
 EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'PROBE_ROLLBACK' THEN RAISE EXCEPTION 'DEVELOPMENT_PROBE_FAILED'; END IF; END;
 SELECT encode(sha256(convert_to(coalesce(jsonb_agg(to_jsonb(relation) ORDER BY id),'[]'::jsonb)::text,'UTF8')),'hex') INTO v_after FROM dojo.tag_relation relation;
 IF v_before IS DISTINCT FROM v_after OR EXISTS(SELECT 1 FROM cardattack_private.receipt WHERE request_id IN ('14690000-0000-4000-8000-000000000001','14690000-0000-4000-8000-000000000002')) THEN RAISE EXCEPTION 'DEVELOPMENT_ROLLBACK_FAILED'; END IF;
 v_proof:=jsonb_build_object('ok',true,'roundTrip',true,'sameRequestReplay',true,'conflict',true,'staleIdentityDenied',true,'fixtureRolledBack',true);
 INSERT INTO dojo.audit_log(actor_user_id,action,feature_key,effect,meta) VALUES(cardattack_private.authorize_v1(false),'cardattack.development.verify.v1','cardattack.development.verify.v1','success',v_proof||jsonb_build_object('login',session_user));
 RETURN v_proof;
END $proof$;

ALTER FUNCTION cardattack_private.issues_v1(name) OWNER TO cardattack_routine_owner;
REVOKE ALL ON FUNCTION cardattack_private.issues_v1(name) FROM PUBLIC;
ALTER FUNCTION cardattack_private.valid_claim_v1(jsonb) OWNER TO cardattack_routine_owner;
REVOKE ALL ON FUNCTION cardattack_private.valid_claim_v1(jsonb) FROM PUBLIC;
ALTER FUNCTION cardattack_private.authorize_v1(boolean) OWNER TO cardattack_routine_owner;
REVOKE ALL ON FUNCTION cardattack_private.authorize_v1(boolean) FROM PUBLIC;
ALTER FUNCTION cardattack_api.health_v1() OWNER TO cardattack_routine_owner;
REVOKE ALL ON FUNCTION cardattack_api.health_v1() FROM PUBLIC;
ALTER FUNCTION cardattack_api.commit_check_v1() OWNER TO cardattack_routine_owner;
REVOKE ALL ON FUNCTION cardattack_api.commit_check_v1() FROM PUBLIC;
ALTER FUNCTION cardattack_api.memberships_read_v1(uuid) OWNER TO cardattack_routine_owner;
REVOKE ALL ON FUNCTION cardattack_api.memberships_read_v1(uuid) FROM PUBLIC;
ALTER FUNCTION cardattack_api.memberships_add_v1(uuid,jsonb) OWNER TO cardattack_routine_owner;
REVOKE ALL ON FUNCTION cardattack_api.memberships_add_v1(uuid,jsonb) FROM PUBLIC;
ALTER FUNCTION cardattack_api.development_verify_v1() OWNER TO cardattack_routine_owner;
REVOKE ALL ON FUNCTION cardattack_api.development_verify_v1() FROM PUBLIC;
REVOKE CREATE ON SCHEMA cardattack_api,cardattack_private FROM cardattack_routine_owner;
DO $delegation$ DECLARE r name; BEGIN r:=CASE current_setting('neon.branch_id',true) WHEN 'br-crimson-fog-ae22ws22' THEN 'cardattack_runtime_dev' WHEN 'br-withered-snow-aea0yck6' THEN 'cardattack_runtime_prod' END;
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
DO $routines$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='cardattack_private' AND proc.proname='issues_v1' AND proc.proargtypes::text='19' AND proc.prorettype=1009 AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('ab697489eb0b1f8305f65abe73521a00e9799628f4b955210a3605b77b5b3764','7e3a28a26639eb072971d35ba6a495b5040bc5eb35d22be2b26af3316e9072b9') AND pg_get_userbyid(proc.proowner)='cardattack_routine_owner' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: cardattack_private.issues_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='cardattack_private' AND proc.proname='valid_claim_v1' AND proc.proargtypes::text='3802' AND proc.prorettype=16 AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('a13e427934ef0c77f1f4c946f77e795f79a651a580074e77436be2b6084db26f','bbf50384982ebfccbc596bebc88c661d64ccbcd38e84fdf2c9586ad97e90639b') AND pg_get_userbyid(proc.proowner)='cardattack_routine_owner' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: cardattack_private.valid_claim_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='cardattack_private' AND proc.proname='authorize_v1' AND proc.proargtypes::text='16' AND proc.prorettype=2950 AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('3feff3b944f851a483fe40cce2a79440612ceba8989566242d9c1b68b2af0ee6','ef66af51315d61db36f6419156afd2e7dc6525839db94a447cdf080f45679886') AND pg_get_userbyid(proc.proowner)='cardattack_routine_owner' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: cardattack_private.authorize_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='cardattack_api' AND proc.proname='health_v1' AND proc.proargtypes::text='' AND proc.prorettype=3802 AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('8208969b6a780f2b3ecafdf24176dcef00682d1ee367576a814b6b59d6a40914','7ec38400fecc35aa74bf9c1a9fae842e7cca56d58a01a0b211d69facc8af8635') AND pg_get_userbyid(proc.proowner)='cardattack_routine_owner' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: cardattack_api.health_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='cardattack_api' AND proc.proname='commit_check_v1' AND proc.proargtypes::text='' AND proc.prorettype=3802 AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('c85b5ead0d9e41efaa25e22c44fb20d47e8a43be1fd01745f5c3ab945f8dbfb9','6c57cd7f32c4187d708ca58b30fefdbf3135dfea9a13620e90fdd316cc1c68dd') AND pg_get_userbyid(proc.proowner)='cardattack_routine_owner' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: cardattack_api.commit_check_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='cardattack_api' AND proc.proname='memberships_read_v1' AND proc.proargtypes::text='2950' AND proc.prorettype=3802 AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('9a369608f6cad331fcff85ba0603e8217d372b2ce17c7f53afa668560119d682','df47ffaab917b4551c9f3516adcb9703a8338caecc5babcf0296d42534177465') AND pg_get_userbyid(proc.proowner)='cardattack_routine_owner' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: cardattack_api.memberships_read_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='cardattack_api' AND proc.proname='memberships_add_v1' AND proc.proargtypes::text='2950 3802' AND proc.prorettype=3802 AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('cb36b9ab1a846511c1ea514ce86643548c93288fc88390e868c10808265be138','a621a429599495bfddc549de84e2869bc8b314794d4d8d66ab4b9139f114491d') AND pg_get_userbyid(proc.proowner)='cardattack_routine_owner' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: cardattack_api.memberships_add_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='cardattack_api' AND proc.proname='development_verify_v1' AND proc.proargtypes::text='' AND proc.prorettype=3802 AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('6e5ca28684d9e39bfc7ac8f6cb1a3cf333abc9ed539b2b49de7b1201ce16c0bc','74dad735b1ab30c70bf6d326e3ca07e0448c80f1461f6bb71dd91944671bdad8') AND pg_get_userbyid(proc.proowner)='cardattack_routine_owner' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: cardattack_api.development_verify_v1'; END IF;
 IF (SELECT count(*) FROM pg_proc proc JOIN pg_namespace namespace ON namespace.oid=proc.pronamespace WHERE namespace.nspname IN ('cardattack_api','cardattack_private'))<>8 OR EXISTS(SELECT 1 FROM pg_proc proc JOIN pg_namespace namespace ON namespace.oid=proc.pronamespace CROSS JOIN LATERAL aclexplode(coalesce(proc.proacl,acldefault('f',proc.proowner))) acl WHERE namespace.nspname IN ('cardattack_api','cardattack_private') AND acl.grantee=0) THEN RAISE EXCEPTION 'routine surface drift'; END IF;
END $routines$;
DO $disabled$ DECLARE r name; BEGIN IF current_database()<>'tullyelly_db' OR current_setting('neon.branch_id',true) IS NULL OR current_setting('neon.branch_id',true) NOT IN ('br-crimson-fog-ae22ws22','br-withered-snow-aea0yck6') THEN RAISE EXCEPTION 'wrong target'; END IF; r:=CASE current_setting('neon.branch_id',true) WHEN 'br-crimson-fog-ae22ws22' THEN 'cardattack_runtime_dev' WHEN 'br-withered-snow-aea0yck6' THEN 'cardattack_runtime_prod' END;
 IF cardinality(cardattack_private.issues_v1(r))<>0 THEN RAISE EXCEPTION 'application security policy mismatch: %',cardattack_private.issues_v1(r); END IF;
 IF NOT EXISTS(SELECT 1 FROM cardattack_private.control WHERE singleton AND branch_id=current_setting('neon.branch_id',true) AND NOT read_enabled AND NOT write_enabled) OR EXISTS(SELECT 1 FROM cardattack_private.client WHERE login<>r OR enabled OR can_read OR can_write) OR NOT EXISTS(SELECT 1 FROM cardattack_private.client WHERE login=r AND actor_id='3139edc3-2957-4804-aabc-814070eab5d2') OR EXISTS(SELECT 1 FROM pg_roles WHERE rolname=r AND rolcanlogin) THEN RAISE EXCEPTION 'installation must stay disabled'; END IF;
END $disabled$;
DO $preserved$ DECLARE v_after jsonb; BEGIN SELECT snapshot INTO v_after FROM (SELECT jsonb_build_object(
 'domain',(SELECT jsonb_object_agg(snapshot.name,snapshot.hash) FROM (
  SELECT 'homie' AS name,encode(sha256(convert_to(coalesce(jsonb_agg(to_jsonb(item) ORDER BY id),'[]'::jsonb)::text,'UTF8')),'hex') AS hash FROM dojo.homie item
  UNION ALL SELECT 'clan',encode(sha256(convert_to(coalesce(jsonb_agg(to_jsonb(item) ORDER BY id),'[]'::jsonb)::text,'UTF8')),'hex') FROM dojo.clan item
  UNION ALL SELECT 'tags',encode(sha256(convert_to(coalesce(jsonb_agg(to_jsonb(item) ORDER BY id),'[]'::jsonb)::text,'UTF8')),'hex') FROM dojo.tags item
  UNION ALL SELECT 'tag_relation',encode(sha256(convert_to(coalesce(jsonb_agg(to_jsonb(item) ORDER BY id),'[]'::jsonb)::text,'UTF8')),'hex') FROM dojo.tag_relation item
  UNION ALL SELECT 'bricks_header',encode(sha256(convert_to(coalesce(jsonb_agg(to_jsonb(item) ORDER BY id),'[]'::jsonb)::text,'UTF8')),'hex') FROM dojo.bricks_header item
  UNION ALL SELECT 'bricks_day',encode(sha256(convert_to(coalesce(jsonb_agg(to_jsonb(item) ORDER BY id),'[]'::jsonb)::text,'UTF8')),'hex') FROM dojo.bricks_day item
 ) snapshot),
 'existing_access',(WITH entries AS (
 SELECT 'schema' AS kind,namespace.oid AS object,0 AS sub,acl.grantee,acl.grantor,acl.privilege_type,acl.is_grantable FROM pg_namespace namespace CROSS JOIN LATERAL aclexplode(coalesce(namespace.nspacl,acldefault('n',namespace.nspowner))) acl WHERE namespace.nspname NOT IN ('cardattack_api','cardattack_private','pg_catalog','information_schema')
 UNION ALL SELECT 'relation',relation.oid,0,acl.grantee,acl.grantor,acl.privilege_type,acl.is_grantable FROM pg_class relation JOIN pg_namespace namespace ON namespace.oid=relation.relnamespace CROSS JOIN LATERAL aclexplode(coalesce(relation.relacl,acldefault(CASE WHEN relation.relkind='S' THEN 's'::"char" ELSE 'r'::"char" END,relation.relowner))) acl WHERE namespace.nspname NOT IN ('cardattack_api','cardattack_private','pg_catalog','information_schema') AND relation.relkind IN ('r','p','v','m','f','S')
 UNION ALL SELECT 'column',attribute.attrelid,attribute.attnum,acl.grantee,acl.grantor,acl.privilege_type,acl.is_grantable FROM pg_attribute attribute JOIN pg_class relation ON relation.oid=attribute.attrelid JOIN pg_namespace namespace ON namespace.oid=relation.relnamespace CROSS JOIN LATERAL aclexplode(attribute.attacl) acl WHERE namespace.nspname NOT IN ('cardattack_api','cardattack_private','pg_catalog','information_schema')
 UNION ALL SELECT 'function',proc.oid,0,acl.grantee,acl.grantor,acl.privilege_type,acl.is_grantable FROM pg_proc proc JOIN pg_namespace namespace ON namespace.oid=proc.pronamespace CROSS JOIN LATERAL aclexplode(coalesce(proc.proacl,acldefault('f',proc.proowner))) acl WHERE namespace.nspname NOT IN ('cardattack_api','cardattack_private','pg_catalog','information_schema')
 UNION ALL SELECT 'database',database.oid,0,acl.grantee,acl.grantor,acl.privilege_type,acl.is_grantable FROM pg_database database CROSS JOIN LATERAL aclexplode(coalesce(database.datacl,acldefault('d',database.datdba))) acl
 ) SELECT encode(sha256(convert_to(coalesce(jsonb_agg(jsonb_build_array(kind,object,sub,grantee,grantor,privilege_type,is_grantable) ORDER BY kind,object,sub,grantee,grantor,privilege_type),'[]'::jsonb)::text,'UTF8')),'hex') AS hash FROM entries WHERE grantee NOT IN (SELECT oid FROM pg_roles WHERE rolname IN ('cardattack_runtime_dev','cardattack_runtime_prod','cardattack_routine_owner'))),
 'existing_default_acl',(SELECT coalesce(jsonb_agg(to_jsonb(defaults) ORDER BY oid),'[]'::jsonb) FROM pg_default_acl defaults),
 'bricks_control',(SELECT jsonb_agg(to_jsonb(item) ORDER BY singleton) FROM automation_private.control item),
 'bricks_client',(SELECT jsonb_agg(to_jsonb(item) ORDER BY login) FROM automation_private.client item),
 'bricks_receipts',(SELECT coalesce(jsonb_agg(to_jsonb(item) ORDER BY request_id),'[]'::jsonb) FROM automation_private.receipt item),
 'bricks_roles',(SELECT jsonb_agg(to_jsonb(role) ORDER BY rolname) FROM pg_roles role WHERE rolname LIKE 'bricks_%'),
 'bricks_memberships',(SELECT jsonb_agg(to_jsonb(delegation) ORDER BY delegation.roleid,delegation.member,delegation.grantor) FROM pg_auth_members delegation WHERE delegation.roleid IN (SELECT oid FROM pg_roles WHERE rolname LIKE 'bricks_%') OR delegation.member IN (SELECT oid FROM pg_roles WHERE rolname LIKE 'bricks_%')),
 'bricks_routines',(SELECT jsonb_agg(to_jsonb(proc) ORDER BY proc.oid) FROM pg_proc proc JOIN pg_namespace namespace ON namespace.oid=proc.pronamespace WHERE namespace.nspname IN ('automation_api','automation_private')),
 'history',(SELECT jsonb_agg(to_jsonb(item) ORDER BY filename) FROM dojo.schema_migration item)
 ) AS snapshot) preserved; IF v_after IS DISTINCT FROM current_setting('cardattack.preservation')::jsonb THEN RAISE EXCEPTION 'CardAttack setup changed existing domain, Bricks or migration state'; END IF; END $preserved$;
COMMIT;
