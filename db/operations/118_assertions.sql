SET LOCAL search_path=pg_catalog,pg_temp;
SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='30s';
SET LOCAL transaction_timeout='60s';
SELECT pg_advisory_xact_lock(hashtextextended('cipher:schema-migrations',0));
DO $target$
BEGIN
 IF current_database()<>'tullyelly_db' OR current_user<>'tullyelly_admin'
 OR coalesce(current_setting('neon.branch_id',true),'') NOT IN ('br-crimson-fog-ae22ws22','br-withered-snow-aea0yck6')
 OR NOT EXISTS (SELECT FROM dojo.schema_migration WHERE filename='117_xp_link_save_v1.sql'
   AND checksum='24cd60bb7419a8439e1490b04ba6fffb8d89b7b6254bb5c17b27cee35c1804f5' AND checksum_algorithm='sha256' AND status='applied' AND applied_at IS NOT NULL AND error_message IS NULL)
 OR EXISTS (SELECT FROM dojo.schema_migration WHERE filename LIKE '117#_%' ESCAPE '#' AND filename<>'117_xp_link_save_v1.sql')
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
 IF NOT EXISTS (SELECT FROM pg_proc WHERE oid='dojo.xp_meal_save_v1(uuid,jsonb,text)'::regprocedure
   AND encode(sha256(convert_to(prosrc,'UTF8')),'hex') IN (
    '1fce9df2fd574765e9375ac733a8da078d8c39ced36e9f1067b8c438e3669654',
    '8d24882d720001e2c6b3a9dd0bc8d27da652f286fc2585b158a560587bbca98b'))
 THEN RAISE EXCEPTION '118 capture function body differs from both reviewed line endings'; END IF;
 IF NOT EXISTS (SELECT FROM pg_proc WHERE oid='dojo.xp_meal_save_v1(uuid,jsonb,text)'::regprocedure
   AND proowner=current_user::regrole AND NOT prosecdef
   AND proconfig=ARRAY['search_path=pg_catalog, pg_temp'] AND proacl IS NOT NULL
   AND NOT EXISTS (SELECT FROM aclexplode(proacl) a WHERE a.grantee<>proowner))
 THEN RAISE EXCEPTION '118 capture owner, execution mode, search path or ACL mismatch'; END IF;
 IF EXISTS(SELECT FROM dojo.xp_meal_receipt) OR (to_regclass('dojo.xp_diner') IS NULL OR to_regclass('dojo.xp_meal_photo') IS NULL OR (SELECT count(*) FROM dojo.xp_reviewer WHERE identity_kind='owner')<>1 OR (SELECT count(*) FROM dojo.xp_criterion WHERE kind='table-schema' AND version=1)<>5)
 THEN RAISE EXCEPTION '118 unexpected capture receipts or missing domain prerequisites'; END IF;
END $verify$;
