-- Generated offline. James runs this complete file ONLY after the canonical migration succeeds.
-- Canonical: db/migrations/108_bricks_credential_bootstrap.sql; SHA-256: 438ddc06c554b5c2da78ea9e09138641ddaba650b1c6432dae02dccdf8ff9770
-- This file verifies effects and records history; it never replays the migration.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='60s';
SELECT pg_advisory_xact_lock(hashtextextended('cipher:schema-migrations',0));
LOCK TABLE dojo.schema_migration IN SHARE ROW EXCLUSIVE MODE;
DO $ledger_guard$
BEGIN
  IF EXISTS(SELECT 1 FROM dojo.schema_migration WHERE filename LIKE '108%' AND filename<>'108_bricks_credential_bootstrap.sql') THEN
    RAISE EXCEPTION '108: migration number occupied';
  END IF;
  IF EXISTS(SELECT 1 FROM dojo.schema_migration WHERE filename='108_bricks_credential_bootstrap.sql' AND
    (checksum IS DISTINCT FROM '438ddc06c554b5c2da78ea9e09138641ddaba650b1c6432dae02dccdf8ff9770' OR checksum_algorithm IS DISTINCT FROM 'sha256' OR
     status IS DISTINCT FROM 'applied' OR applied_at IS NULL OR error_message IS NOT NULL)) THEN
    RAISE EXCEPTION '108: conflicting or failed ledger history; stop for review';
  END IF;
END;
$ledger_guard$;
-- Required effect checks run before any history is recorded, including on reruns.
-- Verify the atomic bootstrap receipt and unchanged policy without reading pg_authid.
-- Final private password/reset/TLS readiness is a later owner-operated proof.
DO $verify$
DECLARE v_branch text:=current_setting('neon.branch_id',true); v_login name;
BEGIN
 IF current_database()<>'tullyelly_db' OR v_branch IS NULL OR v_branch NOT IN ('br-crimson-fog-ae22ws22','br-withered-snow-aea0yck6') THEN RAISE EXCEPTION '108: wrong target'; END IF;
 v_login:=CASE v_branch WHEN 'br-crimson-fog-ae22ws22' THEN 'bricks_runtime_dev' ELSE 'bricks_runtime_prod' END;
 IF NOT EXISTS(SELECT 1 FROM dojo.schema_migration WHERE filename='107_bricks_runtime_enrollment.sql' AND checksum='97db60619080a51a41b00ad418eafec08ada7d8eb473df3dc10a231363a7d133' AND checksum_algorithm='sha256' AND status='applied' AND error_message IS NULL) THEN RAISE EXCEPTION '108: predecessor mismatch'; END IF;
 IF cardinality(automation_private.issues_v1(v_login))<>0 OR NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname=v_login AND rolcanlogin AND rolvaliduntil>clock_timestamp()) OR
 NOT EXISTS(SELECT 1 FROM automation_private.control WHERE singleton AND branch_id=v_branch AND project_id='rough-bush-94516855' AND read_enabled AND write_enabled) OR
 NOT EXISTS(SELECT 1 FROM automation_private.client WHERE login=v_login AND actor_id='3139edc3-2957-4804-aabc-814070eab5d2'::uuid AND enabled AND can_read AND can_write AND expires_at>clock_timestamp()) THEN RAISE EXCEPTION '108: enrollment policy mismatch'; END IF;
 IF (SELECT count(*) FROM dojo.audit_log WHERE action='bricks.credential.bootstrap.v1' AND feature_key='bricks.credential.bootstrap.v1' AND request_id='WU-1409:credential-bootstrap:'||v_branch AND actor_user_id='3139edc3-2957-4804-aabc-814070eab5d2'::uuid AND effect='success' AND meta=jsonb_build_object('login',v_login,'branch_id',v_branch,'credential_phase','temporary-only','final_credential_provisioned',false))<>1 THEN RAISE EXCEPTION '108: bootstrap receipt missing or conflicting'; END IF;
END $verify$;

INSERT INTO dojo.schema_migration
  (filename,checksum,checksum_algorithm,status,applied_at,attempted_at,execution_ms,error_message)
SELECT '108_bricks_credential_bootstrap.sql','438ddc06c554b5c2da78ea9e09138641ddaba650b1c6432dae02dccdf8ff9770','sha256','applied',now(),now(),NULL,NULL
WHERE NOT EXISTS(SELECT 1 FROM dojo.schema_migration WHERE filename='108_bricks_credential_bootstrap.sql');
COMMIT;
