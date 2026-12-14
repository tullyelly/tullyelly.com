-- WU-1409. Reviewed hardening and enrollment; requires managed grant authority.
-- No passwords. Root runner remains separately disabled; no actual build is saved.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='120s';
SELECT pg_advisory_xact_lock(hashtextextended('cipher:schema-migrations',0));
DO $guard$
BEGIN
 IF current_database()<>'tullyelly_db' OR (current_setting('neon.branch_id',true) IS NULL OR current_setting('neon.branch_id',true) NOT IN ('br-crimson-fog-ae22ws22','br-withered-snow-aea0yck6')) THEN RAISE EXCEPTION '106: wrong target'; END IF;
 IF NOT EXISTS(SELECT 1 FROM dojo.schema_migration WHERE filename='105_bricks_automation_boundary.sql' AND status='applied') OR EXISTS(SELECT 1 FROM dojo.schema_migration WHERE filename LIKE '106%') THEN RAISE EXCEPTION '106: predecessor/history mismatch'; END IF;
 IF EXISTS(SELECT 1 FROM pg_database WHERE datallowconn AND
   (NOT has_database_privilege(current_user,oid,'CONNECT WITH GRANT OPTION') OR NOT has_database_privilege(current_user,oid,'TEMP WITH GRANT OPTION'))) OR
    EXISTS(SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='pg_catalog' AND p.proname IN ('lo_create','lo_creat','lo_from_bytea','lo_put','lo_unlink','lo_import','lo_export','pg_notify','pg_logical_emit_message') AND NOT has_function_privilege(current_user,p.oid,'EXECUTE WITH GRANT OPTION')) THEN
  RAISE EXCEPTION '106: Neon-managed grant authority required; STOP, never partially activate';
 END IF;
END $guard$;
-- BEGIN GENERATED PREDECESSOR CHECK
DO $verify$
BEGIN
 IF current_database()<>'tullyelly_db' OR current_setting('neon.branch_id',true) IS NULL OR current_setting('neon.branch_id',true) NOT IN ('br-crimson-fog-ae22ws22','br-withered-snow-aea0yck6') THEN RAISE EXCEPTION 'wrong target'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='automation_private' AND p.proname='issues_v1' AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') IN ('05584478e8e4900433008c1c9888c2b2ab76b7f9a2883db140b07d324aa45469','43f3bd76d430a486be60b02ade70b69b3a1b8dd2e04fcb90ad0d3ee0e8fbac5e') AND p.prosecdef AND pg_get_userbyid(p.proowner)='bricks_routine_owner' AND p.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[]) THEN RAISE EXCEPTION 'routine definition/policy drift: automation_private.issues_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='automation_private' AND p.proname='authorize_v1' AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') IN ('4dbbabbf5d17440455ccd82c57b578b2cc78efff15056b034fd1cace24ff6c4e','e1ca72293fb9a1c091313589cc66e4d338a244b75b71e9c7a3477373a731d302') AND p.prosecdef AND pg_get_userbyid(p.proowner)='bricks_routine_owner' AND p.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[]) THEN RAISE EXCEPTION 'routine definition/policy drift: automation_private.authorize_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='automation_api' AND p.proname='health_v1' AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') IN ('4eb4d48db7ac0f61c3dcaa894a52d2d2be060021501a14052296740741ba1e71','d47c216157e0cf651e608ceda01cebeaf0f0a6c33ac46cf2af6e49a54e17ef22') AND p.prosecdef AND pg_get_userbyid(p.proowner)='bricks_routine_owner' AND p.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[]) THEN RAISE EXCEPTION 'routine definition/policy drift: automation_api.health_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='automation_api' AND p.proname='commit_check_v1' AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') IN ('6511e0431998373cf9a16291ea84d771b48966a7771e08303128d94ea875dead','97455342364d4a69201651a30091c44b52228df54c44d2ac3b16a536a0585a58') AND p.prosecdef AND pg_get_userbyid(p.proowner)='bricks_routine_owner' AND p.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[]) THEN RAISE EXCEPTION 'routine definition/policy drift: automation_api.commit_check_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='automation_api' AND p.proname='bricks_read_v1' AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') IN ('a4f6bac9b83878eb502ccb799ee9d85edea9de0eb7ea9a36d6bdc8cdb658a13a','cd63c5aa1f306b8b0cac78b27aff38d3d02320a0de8cac4b253712cdd34aeffa') AND p.prosecdef AND pg_get_userbyid(p.proowner)='bricks_routine_owner' AND p.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[]) THEN RAISE EXCEPTION 'routine definition/policy drift: automation_api.bricks_read_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='automation_api' AND p.proname='bricks_save_v1' AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') IN ('ee8571a8ad6ca8930889300a71c1bacb6154817a34b7cd8d38e766a5821c173b','32cd4bcd01cbee16fb7aee10a84a1221bc0897b67511fe2b287cc3b26202706a') AND p.prosecdef AND pg_get_userbyid(p.proowner)='bricks_routine_owner' AND p.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[]) THEN RAISE EXCEPTION 'routine definition/policy drift: automation_api.bricks_save_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='automation_api' AND p.proname='development_verify_v1' AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') IN ('5b1e78246a8bbfca4c73dc3a038f60918eb58e4fcb5d57482ce3ab4fb868f192','a33df06b927219c5e0bc850163435c499ef9db1eff284ed25cbfed66e5c62e72') AND p.prosecdef AND pg_get_userbyid(p.proowner)='bricks_routine_owner' AND p.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[]) THEN RAISE EXCEPTION 'routine definition/policy drift: automation_api.development_verify_v1'; END IF;
 IF EXISTS(SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace CROSS JOIN LATERAL aclexplode(p.proacl) a WHERE n.nspname IN ('automation_api','automation_private') AND a.grantee=0) THEN RAISE EXCEPTION 'PUBLIC execute'; END IF;
END $verify$;
DO $predecessor$ BEGIN IF NOT EXISTS(SELECT 1 FROM dojo.schema_migration WHERE filename='105_bricks_automation_boundary.sql' AND checksum='efef0a337369779f6f9fec2fbabd594516757ec11960dcd17382be63b492fec3' AND checksum_algorithm='sha256' AND status='applied') THEN RAISE EXCEPTION '105 checksum mismatch'; END IF; END $predecessor$;
-- END GENERATED PREDECESSOR CHECK
CREATE TEMP TABLE old_database_permissions ON COMMIT DROP AS
 SELECT r.oid AS role_id,d.oid AS database_id,has_database_privilege(r.oid,d.oid,'CONNECT') AS connect,has_database_privilege(r.oid,d.oid,'TEMP') AS temp
 FROM pg_roles r CROSS JOIN pg_database d WHERE r.rolname NOT IN ('bricks_runtime_dev','bricks_runtime_prod','bricks_routine_owner');
CREATE TEMP TABLE old_function_permissions ON COMMIT DROP AS
 SELECT r.oid AS role_id,p.oid AS function_id,has_function_privilege(r.oid,p.oid,'EXECUTE') AS execute
 FROM pg_roles r CROSS JOIN pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
 WHERE r.rolname NOT IN ('bricks_runtime_dev','bricks_runtime_prod','bricks_routine_owner') AND n.nspname='pg_catalog'
 AND p.proname IN ('lo_create','lo_creat','lo_from_bytea','lo_put','lo_unlink','lo_import','lo_export','pg_notify','pg_logical_emit_message');
DO $harden$
DECLARE d record; r record; f record;
BEGIN
 FOR d IN SELECT * FROM pg_database WHERE datallowconn LOOP
  FOR r IN SELECT * FROM old_database_permissions WHERE database_id=d.oid LOOP
   IF r.connect THEN EXECUTE format('GRANT CONNECT ON DATABASE %I TO %I',d.datname,pg_get_userbyid(r.role_id)); END IF;
   IF r.temp THEN EXECUTE format('GRANT TEMP ON DATABASE %I TO %I',d.datname,pg_get_userbyid(r.role_id)); END IF;
  END LOOP;
  EXECUTE format('REVOKE CONNECT,TEMP ON DATABASE %I FROM PUBLIC',d.datname);
 END LOOP;
 FOR f IN SELECT p.oid,p.oid::regprocedure AS signature FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='pg_catalog' AND p.proname IN ('lo_create','lo_creat','lo_from_bytea','lo_put','lo_unlink','lo_import','lo_export','pg_notify','pg_logical_emit_message') LOOP
  FOR r IN SELECT * FROM old_function_permissions WHERE function_id=f.oid AND execute LOOP
   EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO %I',f.signature,pg_get_userbyid(r.role_id));
  END LOOP;
  EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC',f.signature);
 END LOOP;
 IF EXISTS(SELECT 1 FROM old_database_permissions p WHERE p.connect IS DISTINCT FROM has_database_privilege(p.role_id,p.database_id,'CONNECT') OR p.temp IS DISTINCT FROM has_database_privilege(p.role_id,p.database_id,'TEMP')) OR
    EXISTS(SELECT 1 FROM old_function_permissions p WHERE p.execute IS DISTINCT FROM has_function_privilege(p.role_id,p.function_id,'EXECUTE')) THEN RAISE EXCEPTION '106: unrelated effective access changed'; END IF;
END $harden$;
DO $enroll$
DECLARE r name;
BEGIN
 r:=CASE WHEN current_setting('neon.branch_id',true)='br-crimson-fog-ae22ws22' THEN 'bricks_runtime_dev' ELSE 'bricks_runtime_prod' END;
 IF cardinality(automation_private.issues_v1(r))<>0 THEN RAISE EXCEPTION '106: effective security policy still excessive'; END IF;
 EXECUTE format('ALTER ROLE %I LOGIN VALID UNTIL %L',r,clock_timestamp()+interval '90 days');
 UPDATE automation_private.client SET enabled=true,can_read=true,can_write=true,expires_at=clock_timestamp()+interval '90 days',revision=revision+1 WHERE login=r;
 IF NOT FOUND THEN RAISE EXCEPTION '106: enrollment missing'; END IF;
 UPDATE automation_private.control SET read_enabled=true,write_enabled=true,revision=revision+1 WHERE singleton;
END $enroll$;
COMMIT;
