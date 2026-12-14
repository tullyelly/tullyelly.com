-- Generated offline. James runs this complete file ONLY after the canonical migration succeeds.
-- Canonical: db/migrations/105_bricks_automation_boundary.sql; SHA-256: efef0a337369779f6f9fec2fbabd594516757ec11960dcd17382be63b492fec3
-- This file verifies effects and records history; it never replays the migration.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='60s';
SELECT pg_advisory_xact_lock(hashtextextended('cipher:schema-migrations',0));
LOCK TABLE dojo.schema_migration IN SHARE ROW EXCLUSIVE MODE;
DO $ledger_guard$
BEGIN
  IF EXISTS(SELECT 1 FROM dojo.schema_migration WHERE filename LIKE '105%' AND filename<>'105_bricks_automation_boundary.sql') THEN
    RAISE EXCEPTION '105: migration number occupied';
  END IF;
  IF EXISTS(SELECT 1 FROM dojo.schema_migration WHERE filename='105_bricks_automation_boundary.sql' AND
    (checksum IS DISTINCT FROM 'efef0a337369779f6f9fec2fbabd594516757ec11960dcd17382be63b492fec3' OR checksum_algorithm IS DISTINCT FROM 'sha256' OR
     status IS DISTINCT FROM 'applied' OR applied_at IS NULL OR error_message IS NOT NULL)) THEN
    RAISE EXCEPTION '105: conflicting or failed ledger history; stop for review';
  END IF;
END;
$ledger_guard$;
-- Required effect checks run before any history is recorded, including on reruns.
DO $verify$
BEGIN
 IF current_database()<>'tullyelly_db' OR current_setting('neon.branch_id',true) IS NULL OR current_setting('neon.branch_id',true) NOT IN ('br-crimson-fog-ae22ws22','br-withered-snow-aea0yck6') THEN RAISE EXCEPTION 'wrong target'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='automation_private' AND p.proname='issues_v1' AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')='05584478e8e4900433008c1c9888c2b2ab76b7f9a2883db140b07d324aa45469' AND p.prosecdef AND pg_get_userbyid(p.proowner)='bricks_routine_owner' AND p.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[]) THEN RAISE EXCEPTION 'routine definition/policy drift'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='automation_private' AND p.proname='authorize_v1' AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')='4dbbabbf5d17440455ccd82c57b578b2cc78efff15056b034fd1cace24ff6c4e' AND p.prosecdef AND pg_get_userbyid(p.proowner)='bricks_routine_owner' AND p.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[]) THEN RAISE EXCEPTION 'routine definition/policy drift'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='automation_api' AND p.proname='health_v1' AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')='4eb4d48db7ac0f61c3dcaa894a52d2d2be060021501a14052296740741ba1e71' AND p.prosecdef AND pg_get_userbyid(p.proowner)='bricks_routine_owner' AND p.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[]) THEN RAISE EXCEPTION 'routine definition/policy drift'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='automation_api' AND p.proname='commit_check_v1' AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')='6511e0431998373cf9a16291ea84d771b48966a7771e08303128d94ea875dead' AND p.prosecdef AND pg_get_userbyid(p.proowner)='bricks_routine_owner' AND p.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[]) THEN RAISE EXCEPTION 'routine definition/policy drift'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='automation_api' AND p.proname='bricks_read_v1' AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')='a4f6bac9b83878eb502ccb799ee9d85edea9de0eb7ea9a36d6bdc8cdb658a13a' AND p.prosecdef AND pg_get_userbyid(p.proowner)='bricks_routine_owner' AND p.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[]) THEN RAISE EXCEPTION 'routine definition/policy drift'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='automation_api' AND p.proname='bricks_save_v1' AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')='ee8571a8ad6ca8930889300a71c1bacb6154817a34b7cd8d38e766a5821c173b' AND p.prosecdef AND pg_get_userbyid(p.proowner)='bricks_routine_owner' AND p.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[]) THEN RAISE EXCEPTION 'routine definition/policy drift'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='automation_api' AND p.proname='development_verify_v1' AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')='5b1e78246a8bbfca4c73dc3a038f60918eb58e4fcb5d57482ce3ab4fb868f192' AND p.prosecdef AND pg_get_userbyid(p.proowner)='bricks_routine_owner' AND p.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[]) THEN RAISE EXCEPTION 'routine definition/policy drift'; END IF;
 IF EXISTS(SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace CROSS JOIN LATERAL aclexplode(p.proacl) a WHERE n.nspname IN ('automation_api','automation_private') AND a.grantee=0) THEN RAISE EXCEPTION 'PUBLIC execute'; END IF;
END $verify$;
DO $disabled$ BEGIN
 IF EXISTS(SELECT 1 FROM automation_private.control WHERE read_enabled OR write_enabled) OR EXISTS(SELECT 1 FROM automation_private.client WHERE enabled OR can_read OR can_write) OR EXISTS(SELECT 1 FROM pg_roles WHERE rolname IN ('bricks_runtime_dev','bricks_runtime_prod') AND rolcanlogin) THEN RAISE EXCEPTION 'installation not disabled'; END IF;
END $disabled$;

INSERT INTO dojo.schema_migration
  (filename,checksum,checksum_algorithm,status,applied_at,attempted_at,execution_ms,error_message)
SELECT '105_bricks_automation_boundary.sql','efef0a337369779f6f9fec2fbabd594516757ec11960dcd17382be63b492fec3','sha256','applied',now(),now(),NULL,NULL
WHERE NOT EXISTS(SELECT 1 FROM dojo.schema_migration WHERE filename='105_bricks_automation_boundary.sql');
COMMIT;
