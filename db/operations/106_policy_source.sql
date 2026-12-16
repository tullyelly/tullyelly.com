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
 SELECT platform.hash INTO v_hash FROM (__RUNTIME_PLATFORM_SQL__) platform;
 SELECT platform.hash INTO v_owner_hash FROM (__OWNER_PLATFORM_SQL__) platform;
 SELECT dependencies.hash INTO v_dependencies FROM (__DEFINER_DEPENDENCY_SQL__) dependencies;
 IF v_dependencies IS DISTINCT FROM '__DEFINER_SHA__' THEN v_issues:=array_append(v_issues,'DEFINER_DEPENDENCY_DRIFT'); END IF;
 IF v_hash IS DISTINCT FROM '__PLATFORM_SHA__' OR v_owner_hash IS DISTINCT FROM '__PLATFORM_SHA__' THEN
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
