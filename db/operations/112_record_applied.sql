-- Generated offline. James runs this complete file ONLY after the canonical migration succeeds.
-- Canonical: db/migrations/112_experience_domains.sql; SHA-256: b034d4269baf0641b1e3de215782c64149dbbf77a6f798dbfd31be601b69dc8c
-- This file verifies effects and records history; it never replays the migration.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='60s';
SELECT pg_advisory_xact_lock(hashtextextended('cipher:schema-migrations',0));
LOCK TABLE dojo.schema_migration IN SHARE ROW EXCLUSIVE MODE;
DO $ledger_guard$
BEGIN
  IF EXISTS(SELECT 1 FROM dojo.schema_migration WHERE filename LIKE '112%' AND filename<>'112_experience_domains.sql') THEN
    RAISE EXCEPTION '112: migration number occupied';
  END IF;
  IF EXISTS(SELECT 1 FROM dojo.schema_migration WHERE filename='112_experience_domains.sql' AND
    (checksum IS DISTINCT FROM 'b034d4269baf0641b1e3de215782c64149dbbf77a6f798dbfd31be601b69dc8c' OR checksum_algorithm IS DISTINCT FROM 'sha256' OR
     status IS DISTINCT FROM 'applied' OR applied_at IS NULL OR error_message IS NOT NULL)) THEN
    RAISE EXCEPTION '112: conflicting or failed ledger history; stop for review';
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
 OR NOT EXISTS (SELECT FROM dojo.schema_migration WHERE filename='111_experience_core.sql'
   AND checksum='7305d692c894a5d6ba23a9b83cc502218c31fa06b5c1c35a9d83821962124b0b' AND checksum_algorithm='sha256' AND status='applied' AND applied_at IS NOT NULL AND error_message IS NULL)
 OR EXISTS (SELECT FROM dojo.schema_migration WHERE filename LIKE '111#_%' ESCAPE '#' AND filename<>'111_experience_core.sql')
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
     AND relname IN ('xp_shop','xp_office','xp_restaurant','xp_dealer','xp_game','xp_recording','xp_kit','xp_trade','xp_card_set','xp_run','xp_visit','xp_postal','xp_meal','xp_shopping','xp_play','xp_listen','xp_build','xp_milestone','xp_dish','xp_find','xp_lot','xp_batch','xp_slice','xp_lot_event','xp_snapshot_trade','xp_document','xp_passage','xp_fragment','xp_passage_revision','xp_passage_set','xp_set_allocation','xp_passage_clan','xp_clan_allocation','xp_passage_homie','xp_homie_allocation','xp_passage_category','xp_category_allocation','xp_passage_event','xp_passage_subject','xp_passage_trade','xp_citation')) <> 41
 THEN RAISE EXCEPTION 'Incomplete experience schema'; END IF;
END $relations$;
DO $domains$ BEGIN
 IF NOT EXISTS(SELECT FROM pg_constraint WHERE conrelid='dojo.xp_slice'::regclass AND contype='x')
 OR (SELECT count(*) FROM pg_constraint WHERE conrelid='dojo.xp_lot'::regclass AND contype='f')<>2
 OR (SELECT count(*) FROM pg_constraint WHERE conrelid='dojo.xp_build'::regclass AND contype='u')<>1
 THEN RAISE EXCEPTION 'Allocation or build integrity missing'; END IF;
END $domains$;

INSERT INTO dojo.schema_migration
  (filename,checksum,checksum_algorithm,status,applied_at,attempted_at,execution_ms,error_message)
SELECT '112_experience_domains.sql','b034d4269baf0641b1e3de215782c64149dbbf77a6f798dbfd31be601b69dc8c','sha256','applied',now(),now(),NULL,NULL
WHERE NOT EXISTS(SELECT 1 FROM dojo.schema_migration WHERE filename='112_experience_domains.sql');
COMMIT;
