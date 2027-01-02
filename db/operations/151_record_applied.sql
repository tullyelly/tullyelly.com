-- Generated offline. James runs this complete file ONLY after the canonical migration succeeds.
-- Canonical: db/migrations/151_homie_snapshot_create.sql; SHA-256: 0fe30e50c18e45bc03d394ad25fac61922b1e937107914bdbf518242753376ae
-- This file verifies effects and records history; it never replays the migration.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='60s';
SELECT pg_advisory_xact_lock(hashtextextended('cipher:schema-migrations',0));
LOCK TABLE dojo.schema_migration IN SHARE ROW EXCLUSIVE MODE;
DO $ledger_guard$
BEGIN
  IF EXISTS(SELECT 1 FROM dojo.schema_migration WHERE filename LIKE '151%' AND filename<>'151_homie_snapshot_create.sql') THEN
    RAISE EXCEPTION '151: migration number occupied';
  END IF;
  IF EXISTS(SELECT 1 FROM dojo.schema_migration WHERE filename='151_homie_snapshot_create.sql' AND
    (checksum IS DISTINCT FROM '0fe30e50c18e45bc03d394ad25fac61922b1e937107914bdbf518242753376ae' OR checksum_algorithm IS DISTINCT FROM 'sha256' OR
     status IS DISTINCT FROM 'applied' OR applied_at IS NULL OR error_message IS NOT NULL)) THEN
    RAISE EXCEPTION '151: conflicting or failed ledger history; stop for review';
  END IF;
END;
$ledger_guard$;
-- Required effect checks run before any history is recorded, including on reruns.
SET LOCAL search_path=pg_catalog,pg_temp;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='45s';
DO $target$
BEGIN
  IF current_database() <> 'tullyelly_db' OR current_user <> 'tullyelly_admin'
     OR session_user <> current_user OR coalesce(current_setting('neon.branch_id',true),'')
     NOT IN ('br-crimson-fog-ae22ws22','br-withered-snow-aea0yck6') THEN
    RAISE EXCEPTION 'Wrong target or operator';
  END IF;
END $target$;
SELECT pg_advisory_xact_lock(hashtextextended('cipher:schema-migrations',0));
LOCK TABLE dojo.schema_migration, dojo.authz_app, dojo.authz_role, dojo.authz_feature,
  dojo.authz_role_feature, dojo.authz_user_app_role IN SHARE ROW EXCLUSIVE MODE;
DO $scope$
BEGIN
  -- Same intended TCDB admin as 065. Never create a membership or widen access.
  IF (SELECT count(*) FROM dojo.authz_user_app_role m
      JOIN dojo.authz_role r ON r.id=m.role_id
      LEFT JOIN dojo.authz_app a ON a.id=m.app_id
      WHERE r.name='admin' AND (m.app_id IS NULL OR a.slug='tcdb')) <> 1
     OR NOT EXISTS (SELECT FROM dojo.authz_user_app_role m
      JOIN dojo.authz_role r ON r.id=m.role_id
      JOIN dojo.authz_app a ON a.id=m.app_id
      WHERE r.name='admin' AND a.slug='tcdb'
        AND m.user_id='3139edc3-2957-4804-aabc-814070eab5d2') THEN
    RAISE EXCEPTION 'TCDB admin scope changed, review before proceeding';
  END IF;
END $scope$;
DO $effect$
BEGIN
  IF NOT EXISTS (SELECT FROM dojo.authz_feature f
      JOIN dojo.authz_app a ON a.id=f.app_id
      JOIN dojo.authz_role_feature rf ON rf.feature_id=f.id
      JOIN dojo.authz_role r ON r.id=rf.role_id
      WHERE f.key='tcdb.snapshot.create' AND a.slug='tcdb' AND f.enabled
        AND r.name='admin' AND rf.effect='allow')
    OR (SELECT count(*) FROM dojo.authz_role_feature rf
      JOIN dojo.authz_feature f ON f.id=rf.feature_id
      WHERE f.key='tcdb.snapshot.create') <> 1 THEN
    RAISE EXCEPTION 'Unexpected snapshot authorization';
  END IF;
END $effect$;

INSERT INTO dojo.schema_migration
  (filename,checksum,checksum_algorithm,status,applied_at,attempted_at,execution_ms,error_message)
SELECT '151_homie_snapshot_create.sql','0fe30e50c18e45bc03d394ad25fac61922b1e937107914bdbf518242753376ae','sha256','applied',now(),now(),NULL,NULL
WHERE NOT EXISTS(SELECT 1 FROM dojo.schema_migration WHERE filename='151_homie_snapshot_create.sql');
COMMIT;
