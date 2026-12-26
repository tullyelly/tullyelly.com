-- WU-1409; replaces the UNAPPLIED provider-hardening 106.
-- James executes canonical then ledger; 105 is immutable. No provider ACL changes.
-- Repair only: all controls and logins remain disabled. No credential or build.
BEGIN;
SET LOCAL search_path=pg_catalog,pg_temp;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='120s';
SELECT pg_advisory_xact_lock(hashtextextended('cipher:schema-migrations',0));
DO $verify$ BEGIN
 IF current_database()<>'tullyelly_db' OR current_setting('neon.branch_id',true) IS NULL OR current_setting('neon.branch_id',true) NOT IN ('br-crimson-fog-ae22ws22','br-withered-snow-aea0yck6') THEN RAISE EXCEPTION 'wrong target'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='automation_private' AND p.proname='issues_v1' AND p.proargtypes::text='19' AND p.prorettype=1009 AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') IN ('05584478e8e4900433008c1c9888c2b2ab76b7f9a2883db140b07d324aa45469','43f3bd76d430a486be60b02ade70b69b3a1b8dd2e04fcb90ad0d3ee0e8fbac5e') AND p.prosecdef AND p.provolatile='v' AND p.proparallel='u' AND NOT p.proleakproof AND p.prokind='f' AND p.prolang=(SELECT oid FROM pg_language WHERE lanname='plpgsql') AND pg_get_userbyid(p.proowner)='bricks_routine_owner' AND p.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[]) THEN RAISE EXCEPTION 'routine definition/policy drift: automation_private.issues_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='automation_private' AND p.proname='authorize_v1' AND p.proargtypes::text='16' AND p.prorettype=2950 AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') IN ('4dbbabbf5d17440455ccd82c57b578b2cc78efff15056b034fd1cace24ff6c4e','e1ca72293fb9a1c091313589cc66e4d338a244b75b71e9c7a3477373a731d302') AND p.prosecdef AND p.provolatile='v' AND p.proparallel='u' AND NOT p.proleakproof AND p.prokind='f' AND p.prolang=(SELECT oid FROM pg_language WHERE lanname='plpgsql') AND pg_get_userbyid(p.proowner)='bricks_routine_owner' AND p.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[]) THEN RAISE EXCEPTION 'routine definition/policy drift: automation_private.authorize_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='automation_api' AND p.proname='health_v1' AND p.proargtypes::text='' AND p.prorettype=3802 AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') IN ('4eb4d48db7ac0f61c3dcaa894a52d2d2be060021501a14052296740741ba1e71','d47c216157e0cf651e608ceda01cebeaf0f0a6c33ac46cf2af6e49a54e17ef22') AND p.prosecdef AND p.provolatile='v' AND p.proparallel='u' AND NOT p.proleakproof AND p.prokind='f' AND p.prolang=(SELECT oid FROM pg_language WHERE lanname='plpgsql') AND pg_get_userbyid(p.proowner)='bricks_routine_owner' AND p.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[]) THEN RAISE EXCEPTION 'routine definition/policy drift: automation_api.health_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='automation_api' AND p.proname='commit_check_v1' AND p.proargtypes::text='' AND p.prorettype=3802 AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') IN ('6511e0431998373cf9a16291ea84d771b48966a7771e08303128d94ea875dead','97455342364d4a69201651a30091c44b52228df54c44d2ac3b16a536a0585a58') AND p.prosecdef AND p.provolatile='v' AND p.proparallel='u' AND NOT p.proleakproof AND p.prokind='f' AND p.prolang=(SELECT oid FROM pg_language WHERE lanname='plpgsql') AND pg_get_userbyid(p.proowner)='bricks_routine_owner' AND p.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[]) THEN RAISE EXCEPTION 'routine definition/policy drift: automation_api.commit_check_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='automation_api' AND p.proname='bricks_read_v1' AND p.proargtypes::text='25 1082 2950' AND p.prorettype=3802 AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') IN ('a4f6bac9b83878eb502ccb799ee9d85edea9de0eb7ea9a36d6bdc8cdb658a13a','cd63c5aa1f306b8b0cac78b27aff38d3d02320a0de8cac4b253712cdd34aeffa') AND p.prosecdef AND p.provolatile='v' AND p.proparallel='u' AND NOT p.proleakproof AND p.prokind='f' AND p.prolang=(SELECT oid FROM pg_language WHERE lanname='plpgsql') AND pg_get_userbyid(p.proowner)='bricks_routine_owner' AND p.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[]) THEN RAISE EXCEPTION 'routine definition/policy drift: automation_api.bricks_read_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='automation_api' AND p.proname='bricks_save_v1' AND p.proargtypes::text='2950 3802' AND p.prorettype=3802 AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') IN ('ee8571a8ad6ca8930889300a71c1bacb6154817a34b7cd8d38e766a5821c173b','32cd4bcd01cbee16fb7aee10a84a1221bc0897b67511fe2b287cc3b26202706a') AND p.prosecdef AND p.provolatile='v' AND p.proparallel='u' AND NOT p.proleakproof AND p.prokind='f' AND p.prolang=(SELECT oid FROM pg_language WHERE lanname='plpgsql') AND pg_get_userbyid(p.proowner)='bricks_routine_owner' AND p.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[]) THEN RAISE EXCEPTION 'routine definition/policy drift: automation_api.bricks_save_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='automation_api' AND p.proname='development_verify_v1' AND p.proargtypes::text='' AND p.prorettype=3802 AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') IN ('5b1e78246a8bbfca4c73dc3a038f60918eb58e4fcb5d57482ce3ab4fb868f192','a33df06b927219c5e0bc850163435c499ef9db1eff284ed25cbfed66e5c62e72') AND p.prosecdef AND p.provolatile='v' AND p.proparallel='u' AND NOT p.proleakproof AND p.prokind='f' AND p.prolang=(SELECT oid FROM pg_language WHERE lanname='plpgsql') AND pg_get_userbyid(p.proowner)='bricks_routine_owner' AND p.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[]) THEN RAISE EXCEPTION 'routine definition/policy drift: automation_api.development_verify_v1'; END IF;
 IF (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname IN ('automation_api','automation_private'))<>7 OR EXISTS(SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace CROSS JOIN LATERAL aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl WHERE n.nspname IN ('automation_api','automation_private') AND acl.grantee=0) THEN RAISE EXCEPTION 'routine surface drift'; END IF;
END $verify$;

DO $guard$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM dojo.schema_migration WHERE filename='105_bricks_automation_boundary.sql' AND checksum='efef0a337369779f6f9fec2fbabd594516757ec11960dcd17382be63b492fec3' AND checksum_algorithm='sha256' AND status='applied' AND error_message IS NULL) OR EXISTS(SELECT 1 FROM dojo.schema_migration WHERE filename LIKE '106%' OR filename LIKE '107%') THEN RAISE EXCEPTION '106: predecessor/history conflict'; END IF;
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
-- Offline source embedded by bricks:prepare-sql; James runs only the numbered file.
CREATE OR REPLACE FUNCTION automation_private.issues_v1(p_login name) RETURNS text[]
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $issues$
DECLARE
 v_issues text[]:='{}'; v_runtime_role record; v_hash text; v_owner_hash text; v_dependencies text;
 v_expected name; v_column record; v_permission text; v_allowed boolean; v_actual boolean;
BEGIN
 v_expected:=CASE current_setting('neon.branch_id',true)
  WHEN 'br-crimson-fog-ae22ws22' THEN 'bricks_runtime_dev'
  WHEN 'br-withered-snow-aea0yck6' THEN 'bricks_runtime_prod' END;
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
   FROM pg_catalog.pg_auth_members membership WHERE membership.roleid=(SELECT oid FROM pg_catalog.pg_roles WHERE rolname='bricks_routine_owner')) IS DISTINCT FROM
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
WITH subject AS (SELECT 'bricks_routine_owner'::name AS login),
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
 'execute',has_function_privilege('bricks_routine_owner',p.oid,'EXECUTE'),
 'direct',coalesce((SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl WHERE acl.grantee=(SELECT oid FROM pg_roles WHERE rolname='bricks_routine_owner')),'[]'::jsonb)
 ) ORDER BY n.nspname,p.oid),'[]'::jsonb)::text,'UTF8')),'hex') AS hash
 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
 WHERE n.nspname IN ('dojo','auth')) dependencies;
 IF v_dependencies IS DISTINCT FROM '0918be939fc44c10fcf2f2ab454e78cd8672d941f8152193d80a7da22ae60286' THEN v_issues:=array_append(v_issues,'DEFINER_DEPENDENCY_DRIFT'); END IF;
 IF v_hash IS DISTINCT FROM '793a79a611960fa551d8656758b301abc72585a663c1b19162a33fe9a4a6b319' OR v_owner_hash IS DISTINCT FROM '793a79a611960fa551d8656758b301abc72585a663c1b19162a33fe9a4a6b319' THEN
  v_issues:=array_append(v_issues,'NATIVE_POLICY_DRIFT');
 END IF;
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_roles roles WHERE roles.rolname='bricks_routine_owner' AND
   (roles.rolcanlogin OR roles.rolsuper OR roles.rolinherit OR roles.rolcreatedb OR roles.rolcreaterole OR roles.rolreplication OR roles.rolbypassrls)) OR
   EXISTS(SELECT 1 FROM pg_catalog.pg_auth_members membership JOIN pg_catalog.pg_roles roles ON roles.oid=membership.member WHERE roles.rolname='bricks_routine_owner') THEN
  v_issues:=array_append(v_issues,'DEFINER_DRIFT');
 END IF;
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace
  CROSS JOIN LATERAL aclexplode(coalesce(proc.proacl,acldefault('f',proc.proowner))) acl
  WHERE namespace.nspname IN ('automation_api','automation_private') AND acl.grantee=0) THEN
  v_issues:=array_append(v_issues,'PUBLIC_EXECUTE');
 END IF;
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace
  WHERE namespace.nspname IN ('automation_api','automation_private') AND has_function_privilege(p_login,proc.oid,'EXECUTE WITH GRANT OPTION')) THEN
  v_issues:=array_append(v_issues,'GRANT_OPTION');
 END IF;
 -- Catch explicit authority on every other object class (parameters, foreign
 -- servers, types, defaults, tablespaces, etc.), not only table/function grants.
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_shdepend dependency JOIN pg_catalog.pg_roles principal ON principal.oid=dependency.refobjid
  WHERE dependency.refclassid='pg_catalog.pg_authid'::regclass AND principal.rolname IN (p_login,'bricks_routine_owner') AND dependency.deptype IN ('a','o','i') AND NOT (
   (dependency.classid='pg_catalog.pg_database'::regclass AND dependency.objid=(SELECT oid FROM pg_catalog.pg_database WHERE datname=current_database()) AND dependency.deptype='a') OR
   (dependency.dbid=(SELECT oid FROM pg_catalog.pg_database WHERE datname=current_database()) AND (
    (dependency.classid='pg_catalog.pg_namespace'::regclass AND dependency.deptype='a' AND dependency.objid IN (SELECT oid FROM pg_catalog.pg_namespace WHERE
      (principal.rolname=p_login AND nspname='automation_api') OR (principal.rolname='bricks_routine_owner' AND nspname IN ('dojo','auth','automation_api','automation_private')))) OR
    (dependency.classid='pg_catalog.pg_proc'::regclass AND dependency.objid IN (SELECT proc.oid FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace WHERE
      (principal.rolname='bricks_routine_owner' AND namespace.nspname IN ('automation_api','automation_private') AND dependency.deptype='o') OR
      (principal.rolname=p_login AND dependency.deptype='a' AND namespace.nspname='automation_api' AND (proc.oid IN ('automation_api.health_v1()'::regprocedure,'automation_api.commit_check_v1()'::regprocedure,'automation_api.bricks_read_v1(text,date,uuid)'::regprocedure,'automation_api.bricks_save_v1(uuid,jsonb)'::regprocedure) OR (p_login='bricks_runtime_dev' AND proc.oid='automation_api.development_verify_v1()'::regprocedure))))) OR
    (principal.rolname='bricks_routine_owner' AND dependency.classid='pg_catalog.pg_class'::regclass AND dependency.deptype='a' AND dependency.objid IN (SELECT relation.oid FROM pg_catalog.pg_class relation JOIN pg_catalog.pg_namespace namespace ON namespace.oid=relation.relnamespace WHERE
      (namespace.nspname='dojo' AND relation.relname IN ('bricks_header','bricks_day','audit_log','bricks_header_id_seq','bricks_day_id_seq','audit_log_id_seq')) OR
      (namespace.nspname='auth' AND relation.relname='users') OR (namespace.nspname='automation_private' AND relation.relname IN ('control','client','receipt')))))
   ))) THEN v_issues:=array_append(v_issues,'OBJECT_AUTHORITY_DRIFT'); END IF;
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_parameter_acl parameter CROSS JOIN LATERAL aclexplode(parameter.paracl) acl WHERE acl.grantee=0 OR acl.grantee IN (SELECT oid FROM pg_catalog.pg_roles WHERE rolname IN (p_login,'bricks_routine_owner'))) OR
    EXISTS(SELECT 1 FROM pg_catalog.pg_foreign_server server WHERE has_server_privilege(p_login,server.oid,'USAGE') OR has_server_privilege('bricks_routine_owner',server.oid,'USAGE')) THEN
  v_issues:=array_append(v_issues,'UNRELATED_SERVER_AUTHORITY');
 END IF;
 -- Only this backend temporary namespace has implicit CREATE from the already
 -- fingerprinted TEMP capability; explicit grants/owned objects still fail below.
 -- Public native schemas are fingerprinted above. Application and other schemas
 -- are individually checked, including otherwise-unusable CREATE grants.
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_namespace namespace WHERE namespace.nspname NOT IN ('pg_catalog','information_schema','public') AND namespace.oid<>pg_catalog.pg_my_temp_schema()
  AND
  (has_schema_privilege(p_login,namespace.oid,'CREATE') OR
   (namespace.nspname<>'automation_api' AND has_schema_privilege(p_login,namespace.oid,'USAGE')) OR
   has_schema_privilege('bricks_routine_owner',namespace.oid,'CREATE') OR
   (namespace.nspname NOT IN ('dojo','auth','automation_api','automation_private') AND has_schema_privilege('bricks_routine_owner',namespace.oid,'USAGE')))) THEN
  v_issues:=array_append(v_issues,'SCHEMA_ACCESS');
 END IF;
 IF NOT has_schema_privilege(p_login,'automation_api','USAGE') THEN v_issues:=array_append(v_issues,'API_USAGE_MISSING'); END IF;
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
    WHEN 'SELECT' THEN (v_column.schema_name='dojo' AND v_column.table_name IN ('bricks_header','bricks_day')) OR
     (v_column.schema_name='automation_private' AND v_column.table_name IN ('control','client','receipt')) OR
     (v_column.schema_name='auth' AND v_column.table_name='users' AND v_column.attname IN ('id','email'))
    WHEN 'INSERT' THEN (v_column.schema_name='dojo' AND v_column.table_name='bricks_header' AND v_column.attname IN ('subset','lego_id','set_name','tag','piece_count','review_score')) OR
     (v_column.schema_name='dojo' AND v_column.table_name='bricks_day' AND v_column.attname IN ('bricks_header_id','build_date','bags')) OR
     (v_column.schema_name='dojo' AND v_column.table_name='audit_log' AND v_column.attname IN ('action','actor_user_id','feature_key','effect','request_id','meta')) OR
     (v_column.schema_name='automation_private' AND v_column.table_name='receipt')
    WHEN 'UPDATE' THEN (v_column.schema_name='dojo' AND v_column.table_name='bricks_header' AND v_column.attname='lego_id') OR
     (v_column.schema_name='dojo' AND v_column.table_name='bricks_day' AND v_column.attname='bags') OR
     (v_column.schema_name='automation_private' AND v_column.table_name IN ('control','client') AND v_column.attname='revision')
    ELSE false END;
   v_actual:=has_column_privilege('bricks_routine_owner',v_column.table_oid,v_column.attnum,v_permission);
   IF v_actual IS DISTINCT FROM v_allowed OR has_column_privilege('bricks_routine_owner',v_column.table_oid,v_column.attnum,v_permission||' WITH GRANT OPTION') THEN
    v_issues:=array_append(v_issues,'DEFINER_COLUMN_DRIFT'); EXIT;
   END IF;
  END LOOP;
  IF 'DEFINER_COLUMN_DRIFT'=ANY(v_issues) THEN EXIT; END IF;
 END LOOP;
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_class relation JOIN pg_catalog.pg_namespace namespace ON namespace.oid=relation.relnamespace
  WHERE namespace.nspname NOT IN ('pg_catalog','information_schema')
  AND CASE WHEN relation.relkind IN ('r','p','v','m','f') THEN
   has_table_privilege('bricks_routine_owner',relation.oid,'DELETE,TRUNCATE,TRIGGER,REFERENCES,MAINTAIN') OR pg_get_userbyid(relation.relowner)='bricks_routine_owner'
   WHEN relation.relkind='S' THEN
    has_sequence_privilege('bricks_routine_owner',relation.oid,'SELECT,UPDATE') OR
    (has_sequence_privilege('bricks_routine_owner',relation.oid,'USAGE') IS DISTINCT FROM
      (namespace.nspname='dojo' AND relation.relname IN ('bricks_header_id_seq','bricks_day_id_seq','audit_log_id_seq'))) OR
    has_sequence_privilege('bricks_routine_owner',relation.oid,'USAGE WITH GRANT OPTION') ELSE false END) THEN
  v_issues:=array_append(v_issues,'DEFINER_TABLE_DRIFT');
 END IF;
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace
  WHERE namespace.nspname NOT IN ('pg_catalog','information_schema') AND (
    (has_schema_privilege(p_login,namespace.oid,'USAGE') AND has_function_privilege(p_login,proc.oid,'EXECUTE') AND NOT(namespace.nspname='automation_api' AND
      (proc.oid IN ('automation_api.health_v1()'::regprocedure,'automation_api.commit_check_v1()'::regprocedure,
       'automation_api.bricks_read_v1(text,date,uuid)'::regprocedure,'automation_api.bricks_save_v1(uuid,jsonb)'::regprocedure) OR
       (p_login='bricks_runtime_dev' AND proc.oid='automation_api.development_verify_v1()'::regprocedure)))) OR
    (has_schema_privilege('bricks_routine_owner',namespace.oid,'USAGE') AND has_function_privilege('bricks_routine_owner',proc.oid,'EXECUTE') AND namespace.nspname NOT IN ('automation_api','automation_private') AND NOT(namespace.nspname IN ('dojo','auth') AND EXISTS(SELECT 1 FROM aclexplode(coalesce(proc.proacl,acldefault('f',proc.proowner))) acl WHERE acl.grantee=0 AND acl.privilege_type='EXECUTE') AND (NOT proc.prosecdef OR proc.prorettype=2279))))) THEN
  v_issues:=array_append(v_issues,'OTHER_CALLABLE_ROUTINES');
 END IF;
 IF (SELECT count(*) FROM pg_catalog.pg_trigger WHERE tgrelid IN ('dojo.bricks_header'::regclass,'dojo.bricks_day'::regclass) AND NOT tgisinternal AND tgenabled='O' AND tgfoid='dojo.audit_stamp_generic()'::regprocedure)<>2 OR
    (SELECT count(*) FROM pg_catalog.pg_trigger WHERE tgrelid IN ('dojo.bricks_header'::regclass,'dojo.bricks_day'::regclass) AND NOT tgisinternal)<>2 THEN v_issues:=array_append(v_issues,'TRIGGER_DRIFT'); END IF;
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_class WHERE oid IN ('dojo.bricks_header'::regclass,'dojo.bricks_day'::regclass) AND (relrowsecurity OR relforcerowsecurity)) THEN v_issues:=array_append(v_issues,'RLS_CHANGED'); END IF;
 RETURN v_issues;
END $issues$;
CREATE OR REPLACE FUNCTION automation_private.authorize_v1(p_write boolean) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $authorize$
DECLARE v_client automation_private.client; v_control automation_private.control; v_actor uuid; v_expected name;
BEGIN
 v_expected:=CASE current_setting('neon.branch_id',true) WHEN 'br-crimson-fog-ae22ws22' THEN 'bricks_runtime_dev' WHEN 'br-withered-snow-aea0yck6' THEN 'bricks_runtime_prod' END;
 IF p_write THEN
  SELECT * INTO v_control FROM automation_private.control WHERE singleton FOR SHARE;
  SELECT * INTO v_client FROM automation_private.client WHERE login=session_user FOR SHARE;
 ELSE
  SELECT * INTO v_control FROM automation_private.control WHERE singleton;
  SELECT * INTO v_client FROM automation_private.client WHERE login=session_user;
 END IF;
 IF v_expected IS NULL OR session_user IS DISTINCT FROM v_expected OR current_database()<>'tullyelly_db' OR
    v_control.branch_id IS DISTINCT FROM current_setting('neon.branch_id',true) OR v_control.project_id IS DISTINCT FROM 'rough-bush-94516855' THEN RAISE EXCEPTION 'WRONG_TARGET'; END IF;
 IF v_client.login IS NULL OR v_client.enabled IS DISTINCT FROM true OR v_client.can_read IS DISTINCT FROM true OR
    v_control.read_enabled IS DISTINCT FROM true OR v_client.expires_at IS NULL OR v_client.expires_at<=clock_timestamp() OR
    (p_write AND (v_control.write_enabled IS DISTINCT FROM true OR v_client.can_write IS DISTINCT FROM true)) THEN RAISE EXCEPTION 'NOT_AUTHORIZED'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_roles WHERE rolname=session_user AND rolcanlogin AND rolvaliduntil>clock_timestamp()) THEN RAISE EXCEPTION 'LOGIN_REVOKED'; END IF;
 SELECT id INTO v_actor FROM auth.users WHERE id=v_client.actor_id AND lower(email)='giannis@tullyelly.com';
 IF v_actor IS NULL THEN RAISE EXCEPTION 'OWNER_REVOKED'; END IF;
 IF cardinality(automation_private.issues_v1(session_user))<>0 THEN RAISE EXCEPTION 'PRIVILEGE_DRIFT'; END IF;
 RETURN v_actor;
END $authorize$;

DO $binding$ DECLARE r name; BEGIN
 r:=CASE current_setting('neon.branch_id',true) WHEN 'br-crimson-fog-ae22ws22' THEN 'bricks_runtime_dev' WHEN 'br-withered-snow-aea0yck6' THEN 'bricks_runtime_prod' END;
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
DO $verify$ BEGIN
 IF current_database()<>'tullyelly_db' OR current_setting('neon.branch_id',true) IS NULL OR current_setting('neon.branch_id',true) NOT IN ('br-crimson-fog-ae22ws22','br-withered-snow-aea0yck6') THEN RAISE EXCEPTION 'wrong target'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='automation_private' AND p.proname='issues_v1' AND p.proargtypes::text='19' AND p.prorettype=1009 AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') IN ('86691f893a7779920927e1d60b934bbb59001fcbe9da5781e250a61b2b451915','94cd34d2d3f8fedc89e7de68c25d13ed9385888fa2d854a930950af5d6f7d0d7') AND p.prosecdef AND p.provolatile='v' AND p.proparallel='u' AND NOT p.proleakproof AND p.prokind='f' AND p.prolang=(SELECT oid FROM pg_language WHERE lanname='plpgsql') AND pg_get_userbyid(p.proowner)='bricks_routine_owner' AND p.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[]) THEN RAISE EXCEPTION 'routine definition/policy drift: automation_private.issues_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='automation_private' AND p.proname='authorize_v1' AND p.proargtypes::text='16' AND p.prorettype=2950 AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') IN ('c007a986dbb24718239122214804051d27e626ec0a1774369d392c823c4fee80','d7cb998416488036c0e2d705419c77ff7637ca20080068e9958a15c84f28658e') AND p.prosecdef AND p.provolatile='v' AND p.proparallel='u' AND NOT p.proleakproof AND p.prokind='f' AND p.prolang=(SELECT oid FROM pg_language WHERE lanname='plpgsql') AND pg_get_userbyid(p.proowner)='bricks_routine_owner' AND p.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[]) THEN RAISE EXCEPTION 'routine definition/policy drift: automation_private.authorize_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='automation_api' AND p.proname='health_v1' AND p.proargtypes::text='' AND p.prorettype=3802 AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') IN ('4eb4d48db7ac0f61c3dcaa894a52d2d2be060021501a14052296740741ba1e71','d47c216157e0cf651e608ceda01cebeaf0f0a6c33ac46cf2af6e49a54e17ef22') AND p.prosecdef AND p.provolatile='v' AND p.proparallel='u' AND NOT p.proleakproof AND p.prokind='f' AND p.prolang=(SELECT oid FROM pg_language WHERE lanname='plpgsql') AND pg_get_userbyid(p.proowner)='bricks_routine_owner' AND p.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[]) THEN RAISE EXCEPTION 'routine definition/policy drift: automation_api.health_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='automation_api' AND p.proname='commit_check_v1' AND p.proargtypes::text='' AND p.prorettype=3802 AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') IN ('6511e0431998373cf9a16291ea84d771b48966a7771e08303128d94ea875dead','97455342364d4a69201651a30091c44b52228df54c44d2ac3b16a536a0585a58') AND p.prosecdef AND p.provolatile='v' AND p.proparallel='u' AND NOT p.proleakproof AND p.prokind='f' AND p.prolang=(SELECT oid FROM pg_language WHERE lanname='plpgsql') AND pg_get_userbyid(p.proowner)='bricks_routine_owner' AND p.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[]) THEN RAISE EXCEPTION 'routine definition/policy drift: automation_api.commit_check_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='automation_api' AND p.proname='bricks_read_v1' AND p.proargtypes::text='25 1082 2950' AND p.prorettype=3802 AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') IN ('a4f6bac9b83878eb502ccb799ee9d85edea9de0eb7ea9a36d6bdc8cdb658a13a','cd63c5aa1f306b8b0cac78b27aff38d3d02320a0de8cac4b253712cdd34aeffa') AND p.prosecdef AND p.provolatile='v' AND p.proparallel='u' AND NOT p.proleakproof AND p.prokind='f' AND p.prolang=(SELECT oid FROM pg_language WHERE lanname='plpgsql') AND pg_get_userbyid(p.proowner)='bricks_routine_owner' AND p.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[]) THEN RAISE EXCEPTION 'routine definition/policy drift: automation_api.bricks_read_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='automation_api' AND p.proname='bricks_save_v1' AND p.proargtypes::text='2950 3802' AND p.prorettype=3802 AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') IN ('ee8571a8ad6ca8930889300a71c1bacb6154817a34b7cd8d38e766a5821c173b','32cd4bcd01cbee16fb7aee10a84a1221bc0897b67511fe2b287cc3b26202706a') AND p.prosecdef AND p.provolatile='v' AND p.proparallel='u' AND NOT p.proleakproof AND p.prokind='f' AND p.prolang=(SELECT oid FROM pg_language WHERE lanname='plpgsql') AND pg_get_userbyid(p.proowner)='bricks_routine_owner' AND p.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[]) THEN RAISE EXCEPTION 'routine definition/policy drift: automation_api.bricks_save_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='automation_api' AND p.proname='development_verify_v1' AND p.proargtypes::text='' AND p.prorettype=3802 AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') IN ('5b1e78246a8bbfca4c73dc3a038f60918eb58e4fcb5d57482ce3ab4fb868f192','a33df06b927219c5e0bc850163435c499ef9db1eff284ed25cbfed66e5c62e72') AND p.prosecdef AND p.provolatile='v' AND p.proparallel='u' AND NOT p.proleakproof AND p.prokind='f' AND p.prolang=(SELECT oid FROM pg_language WHERE lanname='plpgsql') AND pg_get_userbyid(p.proowner)='bricks_routine_owner' AND p.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[]) THEN RAISE EXCEPTION 'routine definition/policy drift: automation_api.development_verify_v1'; END IF;
 IF (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname IN ('automation_api','automation_private'))<>7 OR EXISTS(SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace CROSS JOIN LATERAL aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl WHERE n.nspname IN ('automation_api','automation_private') AND acl.grantee=0) THEN RAISE EXCEPTION 'routine surface drift'; END IF;
END $verify$;
DO $disabled$ DECLARE r name; BEGIN
 r:=CASE current_setting('neon.branch_id',true) WHEN 'br-crimson-fog-ae22ws22' THEN 'bricks_runtime_dev' WHEN 'br-withered-snow-aea0yck6' THEN 'bricks_runtime_prod' END;
 IF cardinality(automation_private.issues_v1(r))<>0 THEN RAISE EXCEPTION '106: application security policy mismatch: %',automation_private.issues_v1(r); END IF;
 IF NOT EXISTS(SELECT 1 FROM automation_private.control WHERE singleton AND branch_id=current_setting('neon.branch_id',true) AND NOT read_enabled AND NOT write_enabled) OR
 EXISTS(SELECT 1 FROM automation_private.client WHERE enabled OR can_read OR can_write) OR
 EXISTS(SELECT 1 FROM pg_roles WHERE rolname IN ('bricks_runtime_dev','bricks_runtime_prod') AND rolcanlogin) OR
 NOT EXISTS(SELECT 1 FROM automation_private.client WHERE login=r AND actor_id='3139edc3-2957-4804-aabc-814070eab5d2'::uuid) THEN RAISE EXCEPTION '106: disabled environment binding mismatch'; END IF;
END $disabled$;
COMMIT;
