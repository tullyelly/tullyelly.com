-- Generated offline. James runs this complete file ONLY after the canonical migration succeeds.
-- Canonical: db/migrations/111_experience_core.sql; SHA-256: 7305d692c894a5d6ba23a9b83cc502218c31fa06b5c1c35a9d83821962124b0b
-- This file verifies effects and records history; it never replays the migration.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='60s';
SELECT pg_advisory_xact_lock(hashtextextended('cipher:schema-migrations',0));
LOCK TABLE dojo.schema_migration IN SHARE ROW EXCLUSIVE MODE;
DO $ledger_guard$
BEGIN
  IF EXISTS(SELECT 1 FROM dojo.schema_migration WHERE filename LIKE '111%' AND filename<>'111_experience_core.sql') THEN
    RAISE EXCEPTION '111: migration number occupied';
  END IF;
  IF EXISTS(SELECT 1 FROM dojo.schema_migration WHERE filename='111_experience_core.sql' AND
    (checksum IS DISTINCT FROM '7305d692c894a5d6ba23a9b83cc502218c31fa06b5c1c35a9d83821962124b0b' OR checksum_algorithm IS DISTINCT FROM 'sha256' OR
     status IS DISTINCT FROM 'applied' OR applied_at IS NULL OR error_message IS NOT NULL)) THEN
    RAISE EXCEPTION '111: conflicting or failed ledger history; stop for review';
  END IF;
END;
$ledger_guard$;
-- Required effect checks run before any history is recorded, including on reruns.
SET LOCAL search_path=pg_catalog,pg_temp;
SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='30s';
SET LOCAL transaction_timeout='60s';
SELECT pg_advisory_xact_lock(hashtextextended('cipher:schema-migrations',0));
DO $target$
BEGIN
 IF current_database()<>'tullyelly_db' OR current_user<>'tullyelly_admin'
 OR coalesce(current_setting('neon.branch_id',true),'') NOT IN ('br-crimson-fog-ae22ws22','br-withered-snow-aea0yck6')
 OR NOT EXISTS (SELECT FROM dojo.schema_migration WHERE filename='110_cardattack_runtime_enrollment.sql'
   AND checksum='ad03f20faa6018750f7c7d8cc1c58d8cd1114c2f3cee8dc3719ff252ac9f30e2' AND checksum_algorithm='sha256' AND status='applied' AND applied_at IS NOT NULL AND error_message IS NULL)
 OR EXISTS (SELECT FROM dojo.schema_migration WHERE filename LIKE '110#_%' ESCAPE '#' AND filename<>'110_cardattack_runtime_enrollment.sql')
 THEN RAISE EXCEPTION 'Wrong target, owner or predecessor'; END IF;
END $target$;
DO $rights$
BEGIN
 IF EXISTS (SELECT FROM pg_class c WHERE relnamespace='dojo'::regnamespace AND left(relname,3)='xp_'
    AND (relowner<>'tullyelly_admin'::regrole OR EXISTS
      (SELECT FROM aclexplode(c.relacl) a WHERE a.grantee<>c.relowner)
      OR EXISTS (SELECT FROM pg_attribute WHERE attrelid=c.oid AND attacl IS NOT NULL)
      OR EXISTS (SELECT FROM pg_constraint WHERE conrelid=c.oid AND NOT convalidated)
      OR EXISTS (SELECT FROM pg_index WHERE indrelid=c.oid AND NOT indisvalid)))
 THEN RAISE EXCEPTION 'Unexpected experience ownership, ACL, constraint or index'; END IF;
END $rights$;
DO $relations$ BEGIN
 IF (SELECT count(*) FROM pg_class WHERE relnamespace='dojo'::regnamespace AND relkind='r'
     AND relname IN ('xp_collection','xp_subject','xp_alias','xp_subject_tag','xp_event','xp_reviewer','xp_opinion','xp_revision','xp_criterion','xp_answer','xp_historical_score')) <> 11
 THEN RAISE EXCEPTION 'Incomplete experience schema'; END IF;
END $relations$;
DO $core$ BEGIN
 IF (SELECT count(*) FROM dojo.xp_collection)<>9 OR EXISTS (
 SELECT FROM unnest(ARRAY['table-schema','golden-age','save-point','lcs','usps','bricks','trade','sets','crates']) k
 WHERE NOT EXISTS(SELECT FROM dojo.xp_collection WHERE code=k))
 OR EXISTS(SELECT slug,label,singular_label,collection_path,sort_order,id FROM dojo.review_type
 EXCEPT SELECT * FROM dojo.xp_collection)
 OR NOT EXISTS(SELECT FROM pg_constraint WHERE conrelid='dojo.xp_revision'::regclass AND conname='xp_required_answer' AND condeferred)
 THEN RAISE EXCEPTION 'Core collection or integrity mismatch'; END IF;
END $core$;

INSERT INTO dojo.schema_migration
  (filename,checksum,checksum_algorithm,status,applied_at,attempted_at,execution_ms,error_message)
SELECT '111_experience_core.sql','7305d692c894a5d6ba23a9b83cc502218c31fa06b5c1c35a9d83821962124b0b','sha256','applied',now(),now(),NULL,NULL
WHERE NOT EXISTS(SELECT 1 FROM dojo.schema_migration WHERE filename='111_experience_core.sql');
COMMIT;
