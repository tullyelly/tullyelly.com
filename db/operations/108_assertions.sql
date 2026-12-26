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
