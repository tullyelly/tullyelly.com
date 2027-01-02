-- Generated offline. James runs this complete file ONLY after the canonical migration succeeds.
-- Canonical: db/migrations/151_infinity_stone.sql; SHA-256: 08b2e97d92deba86a3b444e93ab547be3b20a9318d30ad0abf79aa6b2bd5985c
-- This file verifies effects and records history; it never replays the migration.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='60s';
SELECT pg_advisory_xact_lock(hashtextextended('cipher:schema-migrations',0));
LOCK TABLE dojo.schema_migration IN SHARE ROW EXCLUSIVE MODE;
DO $ledger_guard$
BEGIN
  IF EXISTS(SELECT 1 FROM dojo.schema_migration WHERE filename LIKE '151%' AND filename<>'151_infinity_stone.sql') THEN
    RAISE EXCEPTION '151: migration number occupied';
  END IF;
  IF EXISTS(SELECT 1 FROM dojo.schema_migration WHERE filename='151_infinity_stone.sql' AND
    (checksum IS DISTINCT FROM '08b2e97d92deba86a3b444e93ab547be3b20a9318d30ad0abf79aa6b2bd5985c' OR checksum_algorithm IS DISTINCT FROM 'sha256' OR
     status IS DISTINCT FROM 'applied' OR applied_at IS NULL OR error_message IS NOT NULL)) THEN
    RAISE EXCEPTION '151: conflicting or failed ledger history; stop for review';
  END IF;
END;
$ledger_guard$;
-- Required effect checks run before any history is recorded, including on reruns.
SET LOCAL search_path=pg_catalog,pg_temp;
SET LOCAL lock_timeout='3s';
SET LOCAL statement_timeout='30s';
DO $target$
BEGIN
 IF current_database()<>'tullyelly_db' OR current_user<>'tullyelly_admin' OR session_user<>current_user
 OR current_setting('neon.branch_id',true) IS DISTINCT FROM 'br-crimson-fog-ae22ws22'
 THEN RAISE EXCEPTION '151 requires reviewed development target and operator'; END IF;
END $target$;
SELECT pg_advisory_xact_lock(hashtextextended('cipher:schema-migrations',0));
LOCK TABLE dojo.schema_migration IN SHARE ROW EXCLUSIVE MODE;
DO $prior$
BEGIN
 IF NOT EXISTS(SELECT FROM dojo.schema_migration WHERE filename='150_experience_set_delta.sql'
 AND checksum='5d8300f0b64ef6e5e12ab708262e2291d43b1c433951be50acfc52471aaedc32'
 AND checksum_algorithm='sha256' AND status='applied' AND applied_at IS NOT NULL AND error_message IS NULL)
 OR EXISTS(SELECT FROM dojo.schema_migration WHERE left(filename,3)>'151'
 OR (left(filename,3)='150' AND filename<>'150_experience_set_delta.sql'))
 THEN RAISE EXCEPTION 'Reconcile migration sequence first'; END IF;
END $prior$;
LOCK TABLE dojo.infinity_stone IN SHARE MODE;
DO $effects$
DECLARE t oid:='dojo.infinity_stone'::regclass;
 f oid:='dojo.guard_infinity_stone()'::regprocedure;
BEGIN
 IF EXISTS(SELECT FROM dojo.infinity_stone)
 OR (SELECT count(*) FROM pg_constraint WHERE conrelid=t AND contype IN ('p','u','f') AND convalidated)<>5
 OR NOT EXISTS(SELECT FROM pg_constraint WHERE conrelid=t AND conname='typed_target' AND convalidated)
 OR (SELECT count(*) FROM pg_index WHERE indrelid=t AND indisunique AND indisvalid)<>3
 OR (SELECT count(*) FROM pg_trigger WHERE tgrelid=t AND tgfoid=f AND tgenabled='O'
     AND tgname IN ('stone_guard','stone_truncate'))<>2
 OR (SELECT prosrc FROM pg_proc WHERE oid=f) IS DISTINCT FROM $expected$
DECLARE reason text;
BEGIN
 IF TG_OP='DELETE' OR TG_OP='TRUNCATE' THEN RAISE EXCEPTION 'Stone addresses are permanent'; END IF;
 IF TG_OP='INSERT' THEN
   IF NEW.status<>'draft' OR NEW.repair_history<>'[]' THEN RAISE EXCEPTION 'Start with a draft'; END IF;
   RETURN NEW;
 END IF;
 IF OLD.status='retired' OR (NEW.id,NEW.code,NEW.serial,NEW.created_at) IS DISTINCT FROM
 (OLD.id,OLD.code,OLD.serial,OLD.created_at) THEN RAISE EXCEPTION 'Reserved Stone identity'; END IF;
 IF OLD.status='draft' AND NEW.status='retired' THEN RAISE EXCEPTION 'Cannot retire an unissued gift'; END IF;
 IF OLD.status<>'draft' AND (NEW.status='draft' OR
  (to_jsonb(NEW)-ARRAY['status','featured','actor','updated_at','repair_history']) IS DISTINCT FROM
  (to_jsonb(OLD)-ARRAY['status','featured','actor','updated_at','repair_history']))
 THEN RAISE EXCEPTION 'Issued gift and destination identity are immutable'; END IF;
 -- Repairs restore resolution of the same key in its owning system.
 IF NEW.repair_history IS DISTINCT FROM OLD.repair_history THEN
   reason:=NEW.repair_history->-1->>'review';
   IF OLD.status='draft' OR coalesce(btrim(reason),'')='' OR
      NEW.repair_history IS DISTINCT FROM (OLD.repair_history || jsonb_build_array(jsonb_build_object('review',reason)))
   THEN RAISE EXCEPTION 'Append a single reviewed repair'; END IF;
   NEW.repair_history:=OLD.repair_history || jsonb_build_array(jsonb_build_object(
     'review',reason,'actor',NEW.actor,'at',statement_timestamp()));
 END IF;
 NEW.updated_at:=statement_timestamp();
 RETURN NEW;
END $expected$
 OR EXISTS(SELECT FROM pg_class c, LATERAL aclexplode(coalesce(c.relacl,acldefault(
   CASE WHEN c.relkind='S' THEN 's'::"char" ELSE 'r'::"char" END,c.relowner))) a
   WHERE c.oid IN(t,'dojo.infinity_stone_id_seq'::regclass)
   AND (c.relowner<>current_user::regrole OR a.grantee<>c.relowner))
 OR EXISTS(SELECT FROM pg_proc p,LATERAL aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a
   WHERE p.oid=f AND (p.prosecdef OR p.proowner<>current_user::regrole OR a.grantee<>p.proowner))
 OR EXISTS(SELECT FROM pg_attribute WHERE attrelid=t AND attacl IS NOT NULL)
 THEN RAISE EXCEPTION 'Unexpected Stone schema, data or privileges'; END IF;
END $effects$;

INSERT INTO dojo.schema_migration
  (filename,checksum,checksum_algorithm,status,applied_at,attempted_at,execution_ms,error_message)
SELECT '151_infinity_stone.sql','08b2e97d92deba86a3b444e93ab547be3b20a9318d30ad0abf79aa6b2bd5985c','sha256','applied',now(),now(),NULL,NULL
WHERE NOT EXISTS(SELECT 1 FROM dojo.schema_migration WHERE filename='151_infinity_stone.sql');
COMMIT;
