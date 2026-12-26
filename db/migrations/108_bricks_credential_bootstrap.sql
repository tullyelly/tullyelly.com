-- WU-1409; OWNER-OPERATED credential bootstrap after verified 107.
-- A disposable initial password lets Neon privately reset a SQL-created role.
-- Never supplies, reads or prints the final password. No expiry/grant changes.
-- Replaces any existing credential; approve only for the initial unused writer.
BEGIN;
SET LOCAL search_path=pg_catalog,pg_temp;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='60s';
SELECT pg_advisory_xact_lock(hashtextextended('cipher:schema-migrations',0));
DO $bootstrap$
DECLARE
 v_branch text:=current_setting('neon.branch_id',true);
 v_login name; v_actor uuid; v_expires timestamptz; v_temporary text; v_request text;
BEGIN
 IF current_database()<>'tullyelly_db' OR v_branch IS NULL OR v_branch NOT IN ('br-crimson-fog-ae22ws22','br-withered-snow-aea0yck6') THEN RAISE EXCEPTION '108: wrong target'; END IF;
 v_login:=CASE v_branch WHEN 'br-crimson-fog-ae22ws22' THEN 'bricks_runtime_dev' ELSE 'bricks_runtime_prod' END;
 v_request:='WU-1409:credential-bootstrap:'||v_branch;
 IF NOT EXISTS(SELECT 1 FROM dojo.schema_migration WHERE filename='107_bricks_runtime_enrollment.sql' AND checksum='97db60619080a51a41b00ad418eafec08ada7d8eb473df3dc10a231363a7d133' AND checksum_algorithm='sha256' AND status='applied' AND applied_at IS NOT NULL AND error_message IS NULL) OR
 EXISTS(SELECT 1 FROM dojo.schema_migration WHERE filename LIKE '108%') THEN RAISE EXCEPTION '108: predecessor/history conflict; never replay credential bootstrap'; END IF;
 IF EXISTS(SELECT 1 FROM dojo.audit_log WHERE action='bricks.credential.bootstrap.v1' AND request_id=v_request) THEN RAISE EXCEPTION '108: bootstrap already committed; investigate ledger read-only'; END IF;
 IF EXISTS(SELECT 1 FROM automation_private.receipt) OR EXISTS(SELECT 1 FROM dojo.audit_log WHERE action IN ('bricks.save.v1','bricks.development.verify.v1')) THEN RAISE EXCEPTION '108: initial enrollment only; preserve active credentials'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname=current_user AND rolcreaterole) OR NOT EXISTS(SELECT 1 FROM pg_auth_members WHERE roleid=(SELECT oid FROM pg_roles WHERE rolname=v_login) AND member=(SELECT oid FROM pg_roles WHERE rolname=current_user) AND admin_option) THEN RAISE EXCEPTION '108: use the existing role-admin operator'; END IF;
 PERFORM 1 FROM automation_private.control WHERE singleton AND branch_id=v_branch AND project_id='rough-bush-94516855' AND read_enabled AND write_enabled FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION '108: enrollment control mismatch'; END IF;
 SELECT actor_id INTO v_actor FROM automation_private.client WHERE login=v_login AND enabled AND can_read AND can_write AND expires_at>clock_timestamp() FOR UPDATE;
 IF v_actor IS DISTINCT FROM '3139edc3-2957-4804-aabc-814070eab5d2'::uuid OR NOT EXISTS(SELECT 1 FROM auth.users WHERE id=v_actor AND lower(email)='giannis@tullyelly.com') THEN RAISE EXCEPTION '108: owner enrollment mismatch'; END IF;
 SELECT rolvaliduntil INTO v_expires FROM pg_roles WHERE rolname=v_login AND rolcanlogin;
 IF v_expires IS NULL OR v_expires<=clock_timestamp() OR cardinality(automation_private.issues_v1(v_login))<>0 THEN RAISE EXCEPTION '108: restricted role not ready'; END IF;
 -- Only a throwaway value can enter server statement history. The final secret
 -- is generated afterwards by the owner-only Neon password-reset interface.
 v_temporary:=replace(gen_random_uuid()::text||gen_random_uuid()::text,'-','');
 EXECUTE format('ALTER ROLE %I PASSWORD %L',v_login,v_temporary);
 v_temporary:=NULL;
 IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname=v_login AND rolcanlogin AND rolvaliduntil IS NOT DISTINCT FROM v_expires) OR cardinality(automation_private.issues_v1(v_login))<>0 THEN RAISE EXCEPTION '108: enrollment policy changed'; END IF;
 INSERT INTO dojo.audit_log(actor_user_id,action,feature_key,request_id,effect,meta)
 VALUES(v_actor,'bricks.credential.bootstrap.v1','bricks.credential.bootstrap.v1',v_request,'success',jsonb_build_object('login',v_login,'branch_id',v_branch,'credential_phase','temporary-only','final_credential_provisioned',false));
END $bootstrap$;
COMMIT;
