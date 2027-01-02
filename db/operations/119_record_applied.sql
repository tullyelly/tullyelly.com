-- Generated offline. James runs this complete file ONLY after the canonical migration succeeds.
-- Canonical: db/migrations/119_xp_antique_save_v1.sql; SHA-256: 97225828531eb4aa518ec7b8765d5ec974c8ae86857a7039552d149c80566c95
-- This file verifies effects and records history; it never replays the migration.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='60s';
SELECT pg_advisory_xact_lock(hashtextextended('cipher:schema-migrations',0));
LOCK TABLE dojo.schema_migration IN SHARE ROW EXCLUSIVE MODE;
DO $ledger_guard$
BEGIN
  IF EXISTS(SELECT 1 FROM dojo.schema_migration WHERE filename LIKE '119%' AND filename<>'119_xp_antique_save_v1.sql') THEN
    RAISE EXCEPTION '119: migration number occupied';
  END IF;
  IF EXISTS(SELECT 1 FROM dojo.schema_migration WHERE filename='119_xp_antique_save_v1.sql' AND
    (checksum IS DISTINCT FROM '97225828531eb4aa518ec7b8765d5ec974c8ae86857a7039552d149c80566c95' OR checksum_algorithm IS DISTINCT FROM 'sha256' OR
     status IS DISTINCT FROM 'applied' OR applied_at IS NULL OR error_message IS NOT NULL)) THEN
    RAISE EXCEPTION '119: conflicting or failed ledger history; stop for review';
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
 OR NOT EXISTS (SELECT FROM dojo.schema_migration WHERE filename='118_xp_meal_save_v1.sql'
   AND checksum='8e804390bcb1f4f1dedf06235f721407ed9ca8115637a16094aedbdde636a2f1' AND checksum_algorithm='sha256' AND status='applied' AND applied_at IS NOT NULL AND error_message IS NULL)
 OR EXISTS (SELECT FROM dojo.schema_migration WHERE filename LIKE '118#_%' ESCAPE '#' AND filename<>'118_xp_meal_save_v1.sql')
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
DO $verify$ BEGIN
 -- DataGrip may transmit the complete dollar-quoted source with CRLF.
 IF NOT EXISTS (SELECT FROM pg_proc WHERE oid='dojo.xp_antique_save_v1(uuid,jsonb,text)'::regprocedure
   AND encode(sha256(convert_to(prosrc,'UTF8')),'hex') IN (
    '0c7f1b03a0081f75194b8af755e76889abd54f023393622f029f78861271cc05',
    'd104154d2df9f3224935c901ba7b8bc1070d6ed264f0e0e841175090b10f0516'))
 THEN RAISE EXCEPTION '119 capture function body differs from both reviewed line endings'; END IF;
 IF NOT EXISTS (SELECT FROM pg_proc WHERE oid='dojo.xp_antique_save_v1(uuid,jsonb,text)'::regprocedure
   AND proowner=current_user::regrole AND NOT prosecdef
   AND proconfig=ARRAY['search_path=pg_catalog, pg_temp'] AND proacl IS NOT NULL
   AND NOT EXISTS (SELECT FROM aclexplode(proacl) a WHERE a.grantee<>proowner))
 THEN RAISE EXCEPTION '119 capture owner, execution mode, search path or ACL mismatch'; END IF;
 IF EXISTS(SELECT FROM dojo.xp_antique_receipt) OR (to_regclass('dojo.xp_booth') IS NULL OR to_regclass('dojo.xp_find_link') IS NULL OR to_regclass('dojo.xp_find_related') IS NULL OR (SELECT count(*) FROM dojo.xp_reviewer WHERE identity_kind='owner')<>1 OR (SELECT count(*) FROM dojo.xp_criterion WHERE kind='golden-age' AND version=1)<>4)
 THEN RAISE EXCEPTION '119 unexpected capture receipts or missing domain prerequisites'; END IF;
END $verify$;

INSERT INTO dojo.schema_migration
  (filename,checksum,checksum_algorithm,status,applied_at,attempted_at,execution_ms,error_message)
SELECT '119_xp_antique_save_v1.sql','97225828531eb4aa518ec7b8765d5ec974c8ae86857a7039552d149c80566c95','sha256','applied',now(),now(),NULL,NULL
WHERE NOT EXISTS(SELECT 1 FROM dojo.schema_migration WHERE filename='119_xp_antique_save_v1.sql');
COMMIT;
