SET LOCAL search_path=pg_catalog,pg_temp;
SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='30s';
SET LOCAL transaction_timeout='60s';
SELECT pg_advisory_xact_lock(hashtextextended('cipher:schema-migrations',0));
DO $target$
BEGIN
 IF current_database()<>'tullyelly_db' OR current_user<>'tullyelly_admin'
 OR coalesce(current_setting('neon.branch_id',true),'') NOT IN ('br-crimson-fog-ae22ws22','br-withered-snow-aea0yck6')
 OR NOT EXISTS (SELECT FROM dojo.schema_migration WHERE filename='114_xp_lcs_save_v1.sql'
   AND checksum='43685d9c8cbcc3661b6ad93d9f764b7a7099ec2cf240ffd95a6be6e14e31faf2' AND checksum_algorithm='sha256' AND status='applied' AND applied_at IS NOT NULL AND error_message IS NULL)
 OR EXISTS (SELECT FROM dojo.schema_migration WHERE filename LIKE '114#_%' ESCAPE '#' AND filename<>'114_xp_lcs_save_v1.sql')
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
 IF NOT EXISTS (SELECT FROM pg_proc WHERE oid='dojo.xp_trade_save_v1(uuid,jsonb,text)'::regprocedure
   AND encode(sha256(convert_to(prosrc,'UTF8')),'hex') IN (
    '400c14523a668d3930afe3a4ffb63a60f76306241ddba184ac80ab254c619964',
    'a01b921728f4c9347163d013ab5ac9021b6fc2ecc65d191a25ab4d76c7758032'))
 THEN RAISE EXCEPTION '115 capture function body differs from both reviewed line endings'; END IF;
 IF NOT EXISTS (SELECT FROM pg_proc WHERE oid='dojo.xp_trade_save_v1(uuid,jsonb,text)'::regprocedure
   AND proowner=current_user::regrole AND NOT prosecdef
   AND proconfig=ARRAY['search_path=pg_catalog, pg_temp'] AND proacl IS NOT NULL
   AND NOT EXISTS (SELECT FROM aclexplode(proacl) a WHERE a.grantee<>proowner))
 THEN RAISE EXCEPTION '115 capture owner, execution mode, search path or ACL mismatch'; END IF;
 IF EXISTS(SELECT FROM dojo.xp_trade_receipt) OR (to_regclass('dojo.xp_processing') IS NULL)
 THEN RAISE EXCEPTION '115 unexpected capture receipts or missing domain prerequisites'; END IF;
END $verify$;
