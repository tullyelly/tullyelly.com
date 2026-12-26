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
 SELECT platform.hash INTO v_hash FROM (__RUNTIME_PLATFORM_SQL__) platform;
 SELECT platform.hash INTO v_owner_hash FROM (__OWNER_PLATFORM_SQL__) platform;
 SELECT dependencies.hash INTO v_dependencies FROM (__DEFINER_DEPENDENCY_SQL__) dependencies;
 IF v_dependencies IS DISTINCT FROM '__DEFINER_SHA__' THEN v_issues:=array_append(v_issues,'DEFINER_DEPENDENCY_DRIFT'); END IF;
 IF v_hash IS DISTINCT FROM '__PLATFORM_SHA__' OR v_owner_hash IS DISTINCT FROM '__PLATFORM_SHA__' THEN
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
 SELECT topology.hash INTO v_hash FROM (__TRIGGER_POLICY_SQL__) topology;
 IF v_hash IS DISTINCT FROM '__TRIGGER_SHA__' THEN v_issues:=array_append(v_issues,'TRIGGER_DRIFT'); END IF;
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_class relation JOIN pg_catalog.pg_namespace namespace ON namespace.oid=relation.relnamespace WHERE ((namespace.nspname='dojo' AND relation.relname IN ('tags','homie','clan','tag_relation','unclejimmy_squad_item')) OR namespace.nspname='cardattack_private' OR (namespace.nspname='auth' AND relation.relname='users')) AND (relation.relrowsecurity OR relation.relforcerowsecurity)) THEN v_issues:=array_append(v_issues,'RLS_CHANGED'); END IF;
 RETURN v_issues;
END $issues$;
