-- Generated offline. James runs this complete file ONLY after the canonical migration succeeds.
-- Canonical: db/migrations/123_xp_listen_save_v1.sql; SHA-256: 0748ab932164276076bf0b588e814c8adfeabbbbb372392ab807e16f556c8d3b
-- This file verifies effects and records history; it never replays the migration.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='60s';
SELECT pg_advisory_xact_lock(hashtextextended('cipher:schema-migrations',0));
LOCK TABLE dojo.schema_migration IN SHARE ROW EXCLUSIVE MODE;
DO $ledger_guard$
BEGIN
  IF EXISTS(SELECT 1 FROM dojo.schema_migration WHERE filename LIKE '123%' AND filename<>'123_xp_listen_save_v1.sql') THEN
    RAISE EXCEPTION '123: migration number occupied';
  END IF;
  IF EXISTS(SELECT 1 FROM dojo.schema_migration WHERE filename='123_xp_listen_save_v1.sql' AND
    (checksum IS DISTINCT FROM '0748ab932164276076bf0b588e814c8adfeabbbbb372392ab807e16f556c8d3b' OR checksum_algorithm IS DISTINCT FROM 'sha256' OR
     status IS DISTINCT FROM 'applied' OR applied_at IS NULL OR error_message IS NOT NULL)) THEN
    RAISE EXCEPTION '123: conflicting or failed ledger history; stop for review';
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
 OR NOT EXISTS (SELECT FROM dojo.schema_migration WHERE filename='122_xp_build_save_v1.sql'
   AND checksum='83588661e7561efe62b825dc5869ebf5415cb650a458118071c13f23771e35fd' AND checksum_algorithm='sha256' AND status='applied' AND applied_at IS NOT NULL AND error_message IS NULL)
 OR EXISTS (SELECT FROM dojo.schema_migration WHERE filename LIKE '122#_%' ESCAPE '#' AND filename<>'122_xp_build_save_v1.sql')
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
 IF NOT EXISTS (SELECT FROM pg_proc WHERE oid='dojo.xp_listen_save_v1(uuid,jsonb,text)'::regprocedure
   AND encode(sha256(convert_to(prosrc,'UTF8')),'hex') IN (
    'ec6f519cca52a9fcf5f23182042e9b66d0f58f401e2bb399e328c0d72b4a8140',
    '330a9317ff83e587bee5763a057491a549055a8802531a22eeb5b1462064465f'))
 THEN RAISE EXCEPTION '123 capture function body differs from both reviewed line endings'; END IF;
 IF NOT EXISTS (SELECT FROM pg_proc WHERE oid='dojo.xp_listen_save_v1(uuid,jsonb,text)'::regprocedure
   AND proowner=current_user::regrole AND NOT prosecdef
   AND proconfig=ARRAY['search_path=pg_catalog, pg_temp'] AND proacl IS NOT NULL
   AND NOT EXISTS (SELECT FROM aclexplode(proacl) a WHERE a.grantee<>proowner))
 THEN RAISE EXCEPTION '123 capture owner, execution mode, search path or ACL mismatch'; END IF;
 IF EXISTS(SELECT FROM dojo.xp_listen_receipt) OR (EXISTS(SELECT FROM dojo.xp_listen) OR (SELECT count(*) FROM dojo.xp_reviewer WHERE identity_kind='owner')<>1
 OR NOT EXISTS(SELECT FROM dojo.xp_criterion WHERE kind='crates' AND code='production' AND version=1)
 OR NOT EXISTS(SELECT FROM pg_attribute WHERE attrelid='dojo.xp_recording'::regclass AND attname='edition' AND NOT attisdropped))
 THEN RAISE EXCEPTION '123 unexpected capture receipts or missing domain prerequisites'; END IF;
END $verify$;

INSERT INTO dojo.schema_migration
  (filename,checksum,checksum_algorithm,status,applied_at,attempted_at,execution_ms,error_message)
SELECT '123_xp_listen_save_v1.sql','0748ab932164276076bf0b588e814c8adfeabbbbb372392ab807e16f556c8d3b','sha256','applied',now(),now(),NULL,NULL
WHERE NOT EXISTS(SELECT 1 FROM dojo.schema_migration WHERE filename='123_xp_listen_save_v1.sql');
COMMIT;
