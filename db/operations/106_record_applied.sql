-- Generated offline. James runs this complete file ONLY after the canonical migration succeeds.
-- Canonical: db/migrations/106_bricks_application_policy.sql; SHA-256: 0fc3d7dadf8a2ffdc2ba8e1d0d52f49bf1abb7a05e600a919d434647df77cc74
-- This file verifies effects and records history; it never replays the migration.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='60s';
SELECT pg_advisory_xact_lock(hashtextextended('cipher:schema-migrations',0));
LOCK TABLE dojo.schema_migration IN SHARE ROW EXCLUSIVE MODE;
DO $ledger_guard$
BEGIN
  IF EXISTS(SELECT 1 FROM dojo.schema_migration WHERE filename LIKE '106%' AND filename<>'106_bricks_application_policy.sql') THEN
    RAISE EXCEPTION '106: migration number occupied';
  END IF;
  IF EXISTS(SELECT 1 FROM dojo.schema_migration WHERE filename='106_bricks_application_policy.sql' AND
    (checksum IS DISTINCT FROM '0fc3d7dadf8a2ffdc2ba8e1d0d52f49bf1abb7a05e600a919d434647df77cc74' OR checksum_algorithm IS DISTINCT FROM 'sha256' OR
     status IS DISTINCT FROM 'applied' OR applied_at IS NULL OR error_message IS NOT NULL)) THEN
    RAISE EXCEPTION '106: conflicting or failed ledger history; stop for review';
  END IF;
END;
$ledger_guard$;
-- Required effect checks run before any history is recorded, including on reruns.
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

INSERT INTO dojo.schema_migration
  (filename,checksum,checksum_algorithm,status,applied_at,attempted_at,execution_ms,error_message)
SELECT '106_bricks_application_policy.sql','0fc3d7dadf8a2ffdc2ba8e1d0d52f49bf1abb7a05e600a919d434647df77cc74','sha256','applied',now(),now(),NULL,NULL
WHERE NOT EXISTS(SELECT 1 FROM dojo.schema_migration WHERE filename='106_bricks_application_policy.sql');
COMMIT;
