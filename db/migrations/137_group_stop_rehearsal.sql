-- WU-1662. James only. Keep host disabled. Production verifies only.
BEGIN;
SET LOCAL search_path=pg_catalog,pg_temp;
SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='30s';
SET LOCAL transaction_timeout='60s';
SELECT pg_advisory_xact_lock(hashtextextended('cipher:schema-migrations',0));
LOCK TABLE dojo.schema_migration IN SHARE ROW EXCLUSIVE MODE;
DO $target$ BEGIN
 IF current_database()<>'tullyelly_db' OR current_user<>'tullyelly_admin' OR session_user<>current_user
 OR coalesce(current_setting('neon.branch_id',true),'') NOT IN ('br-crimson-fog-ae22ws22','br-withered-snow-aea0yck6')
 THEN RAISE EXCEPTION 'Wrong target or operator'; END IF;
 IF EXISTS(WITH expected(filename,checksum) AS (VALUES
('130_experiences_group.sql','df9b49d77dfa81709526782ea8793c2e84854bf5dd393b6bb5ae933d6956a480'),
('131_experiences_lcs_dev.sql','999ea2633ee8822b0557b5b26f8d26faa31a016e02621e866597aae547f1db1e'),
('132_experiences_session_guard.sql','0abf6438e6c5650aa38c0de9c260c3ade8dcf316016435bb11090127c203224a'),
('133_experiences_postal_dev.sql','79204aaf5ebfc2de5ff49060ffea04683de8af4bb8c8182a77509630c6be9efb'),
('134_disable_lcs.sql','09acb48b5498b7b7a9ee32852a5abd55f8ba1076a43f13b1ae9c095b142880b3'),
('135_reconcile_experiences.sql','2017aa5f8728822844a2aa104677215d4095c62c2c294f45038fe8c15190ccba'),
('136_experiences_dev_login.sql','05e01c37f9daea1c59256c09acf4e8fc213e53f610a2ef1d69986cc3b2281b81')
 ), actual AS (SELECT * FROM dojo.schema_migration WHERE substring(filename from '^[0-9]+')::numeric>=130
 AND filename<>'137_group_stop_rehearsal.sql')
 SELECT FROM expected e FULL JOIN actual a USING(filename)
 WHERE a.filename IS NULL OR e.filename IS NULL OR a.checksum IS DISTINCT FROM e.checksum
 OR a.checksum_algorithm IS DISTINCT FROM 'sha256' OR a.status IS DISTINCT FROM 'applied'
 OR a.applied_at IS NULL OR a.error_message IS NOT NULL)
 THEN RAISE EXCEPTION 'Unexpected migration history'; END IF;
END $target$;
LOCK TABLE experiences_private.enrollment, experiences_private.operation IN SHARE ROW EXCLUSIVE MODE;
DO $profile$
BEGIN
 PERFORM pg_stat_clear_snapshot();
 IF EXISTS(SELECT FROM pg_stat_activity WHERE usename IN ('experiences_runtime_dev','experiences_runtime_prod'))
 THEN RAISE EXCEPTION 'Drain Experiences sessions'; END IF;
 IF (SELECT count(*) FROM experiences_private.enrollment)<>1
 OR NOT EXISTS(SELECT FROM experiences_private.enrollment e JOIN pg_roles r ON r.rolname=e.login
 WHERE e.singleton AND NOT e.enabled AND CASE WHEN current_setting('neon.branch_id')='br-crimson-fog-ae22ws22'
 THEN r.rolcanlogin AND e.issued_at IS NOT NULL AND e.issued_at<=clock_timestamp()
 AND e.expires_at=r.rolvaliduntil AND e.expires_at='2027-03-31 06:00:19.647403+00'::timestamptz
 AND e.expires_at>clock_timestamp() AND e.expires_at-e.issued_at<=interval '2160 hours'
 ELSE NOT r.rolcanlogin AND e.issued_at IS NULL AND e.expires_at IS NULL AND r.rolvaliduntil IS NULL END AND e.actor='3139edc3-2957-4804-aabc-814070eab5d2'
 AND ((e.branch_id='br-withered-snow-aea0yck6' AND e.login='experiences_runtime_prod' AND e.branch_id=current_setting('neon.branch_id'))
 OR (e.branch_id='br-crimson-fog-ae22ws22' AND e.login='experiences_runtime_dev' AND e.branch_id=current_setting('neon.branch_id')))
 AND NOT EXISTS(SELECT FROM pg_shdepend WHERE refclassid='pg_authid'::regclass AND refobjid=r.oid
 AND dbid<>(SELECT oid FROM pg_database WHERE datname=current_database())))
 THEN RAISE EXCEPTION 'Expected disabled binding and reviewed login state'; END IF;
 IF (SELECT array_agg(operation ORDER BY operation COLLATE "C") FROM experiences_private.operation)
 IS DISTINCT FROM ARRAY['card.lcs.save.v1','experience.postal.save.v1']
 OR EXISTS(SELECT FROM experiences_private.operation WHERE enabled OR approval IS NOT NULL OR approved_at IS NOT NULL)
 OR EXISTS(SELECT FROM xp_lcs_private.control WHERE enabled OR expires_at IS NOT NULL OR enrolled_at IS NOT NULL)
 THEN RAISE EXCEPTION 'Unexpected operation or standalone approval'; END IF;
 IF EXISTS(SELECT FROM experiences_private.audit) OR EXISTS(SELECT FROM dojo.xp_lcs_receipt)
 OR EXISTS(SELECT FROM dojo.xp_postal_receipt)
 OR EXISTS(SELECT FROM dojo.audit_log WHERE action='experiences.credential.bootstrap.v1')
 THEN RAISE EXCEPTION 'Preserve existing evidence and reconcile separately'; END IF;
 IF (WITH roles AS (
 SELECT (SELECT login::regrole FROM experiences_private.enrollment) client,
 'experiences_lcs_owner'::regrole lcs,'experiences_postal_owner'::regrole postal
), expected(signature,owner_id,lf,crlf) AS (VALUES
('experiences_private.drain_v1()','tullyelly_admin'::regrole,'24157b79dc7a918f4e4ae9f4490c9ac901d2f006f1b9a0901ee6baebbe2ded02','c58b5250f0923fbf32a4458e65dc3b09ae1ebef4022c236ed483c9f640d271c5'),
('experiences_private.guard_v1(text,boolean)','tullyelly_admin'::regrole,'f3da69e80f940945bfcec2b5d7c1c11bd4dd6fe4b930175dcd1912ccf72d120a','53ddb32996c718f30f930567961d52e854dcac5564e6bb376e05afdfdb53dc62'),
('experiences_api.lcs_ready_v1()','experiences_lcs_owner'::regrole,'a1d1642f92f15bf1fe8d62962a57dc3825c20225f32a0edd14bffe80084e1060','d5728ca7b2b0203b2ff75305fd9bcf1acbc29349bc8bbdb62cfa6c2378216203'),
('experiences_api.lcs_commit_v1(uuid,text)','experiences_lcs_owner'::regrole,'774c70e412f911e9e5d92a8d889f9df611f8519320ed1df4aaad0b54fb6948e5','aea33bba9e015a24465a2d304135d044485a8c674420a198ca782e18d9fc4346'),
('experiences_api.lcs_save_v1(uuid,jsonb,text)','experiences_lcs_owner'::regrole,'a10876a1ef3ff17f94908355c6b6cd81927ec24f44c5cc680bc3842b92933d20','5ce3d5e1046654ca2d3b73bb483b6bce3bdedb696bacc9c1031213c82ae731df'),
('experiences_api.lcs_read_v1(uuid,jsonb)','experiences_lcs_owner'::regrole,'c3c293dacdeb6b35c45c285eaf58d54b9333609cdb468f1deb2352064bcf140e','e759bc86159b59e1b3ca1d5791eaa971d9005366653ea8b160540ae41efac4ec'),
('experiences_api.postal_ready_v1()','experiences_postal_owner'::regrole,'dba141736bc64efad8be739c4856d4fa703740493a46c6815bfd84b72e05cb27','a3f92fd7e8021a199972d7d820e1d8c5702096fb9885c0ce36585f883c01a758'),
('experiences_api.postal_commit_v1(uuid,text)','experiences_postal_owner'::regrole,'59813d14c2e38dd4dfd13d8af153ca44875634cc2c9cce81f199b658bd494fd3','d1413e511dda53575be99d7fc43892c29056f8b80039f983bf610f2d12898b09'),
('experiences_api.postal_save_v1(uuid,jsonb,text)','experiences_postal_owner'::regrole,'2283a1136b71b1cb57ad1a09cce2aefbffc489590ee4139580ce68f553d65a67','964a8f355582d15012a1bf6f2f20d651771c10c8eae649f971c43fe6c0709570'),
('experiences_api.postal_read_v1(uuid,jsonb)','experiences_postal_owner'::regrole,'a80bc03b2f05ba10cbad48a57e11d7f6f377656c500fd1304c439e1be065c2ac','3e7539cd6037d75d0592de8b30b6c22b6b9efc09d044589b0bbc4ca7564352f1'),
('dojo.xp_lcs_save_v1(uuid,jsonb,text)','tullyelly_admin'::regrole,'2c12824c57f6c048398f8bd67f8d12b3bdc2928a6935f2849c6c019423ddbd75','f80caccc44a5b94ec42256c756b185ae23652af81141ce1628933ab7fa225c9a'),
('dojo.xp_postal_save_v1(uuid,jsonb,text)','tullyelly_admin'::regrole,'5aea9a4a87fa03c63a7a99427f1aa58d61f813c18b59b338d15f0a00d0102188','d16da2829a12b1b30b5217086f5dd728566a66860184e143c0838a6e884c581e')
), actual AS (
 SELECT p.*,n.nspname,n.nspname||'.'||p.proname||'('||replace(oidvectortypes(p.proargtypes),' ','')||')' signature
 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
 WHERE n.nspname IN ('experiences_private','experiences_api') OR
 (n.nspname='dojo' AND p.proname IN ('xp_lcs_save_v1','xp_postal_save_v1'))
), rights AS (
 SELECT n.nspname||'.'||c.relname AS object_name, ''::text col,a.* FROM pg_class c
 JOIN pg_namespace n ON n.oid=c.relnamespace CROSS JOIN LATERAL aclexplode(c.relacl) a
 UNION ALL
 SELECT n.nspname||'.'||c.relname,t.attname::text,a.* FROM pg_attribute t JOIN pg_class c ON c.oid=t.attrelid
 JOIN pg_namespace n ON n.oid=c.relnamespace CROSS JOIN LATERAL aclexplode(t.attacl) a WHERE t.attacl IS NOT NULL
), grants AS (
 SELECT grantee::regrole::text||':'||object_name||':'||col||':'||privilege_type privilege,grantor,is_grantable
 FROM rights,roles WHERE grantee IN(client,lcs,postal) OR (object_name LIKE 'experiences#_private.%' ESCAPE '#' AND grantee<>'tullyelly_admin'::regrole)
)
SELECT current_database()='tullyelly_db' AND current_setting('neon.branch_id') IN ('br-crimson-fog-ae22ws22','br-withered-snow-aea0yck6')
 AND (SELECT count(*) FROM pg_roles WHERE left(rolname,12)='experiences_')=3
 AND NOT EXISTS(SELECT FROM pg_roles WHERE oid IN(client,lcs,postal) AND
 (rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolinherit OR rolbypassrls OR rolconfig IS NOT NULL
 OR (oid<>client AND rolcanlogin) OR (oid=client AND (rolconnlimit<>2 OR rolcanlogin<>(rolname='experiences_runtime_dev')
 OR (rolcanlogin AND (rolvaliduntil IS NULL OR NOT isfinite(rolvaliduntil) OR rolvaliduntil<=clock_timestamp() OR rolvaliduntil>clock_timestamp()+interval '2160 hours'))))))
 AND NOT EXISTS(SELECT FROM pg_db_role_setting WHERE setrole IN(client,lcs,postal))
 AND NOT EXISTS(SELECT FROM pg_auth_members WHERE member IN(client,lcs,postal) OR (roleid IN(client,lcs,postal)
 AND (member<>'tullyelly_admin'::regrole OR NOT admin_option OR set_option OR inherit_option OR grantor<>'cloud_admin'::regrole)))
 AND NOT EXISTS(SELECT FROM pg_namespace n WHERE n.nspname !~ '^pg_(toast|temp)' AND n.nspname NOT IN ('pg_catalog','information_schema')
 AND (has_schema_privilege(client,n.oid,'CREATE') OR has_schema_privilege(lcs,n.oid,'CREATE') OR has_schema_privilege(postal,n.oid,'CREATE')
 OR (n.nspname NOT IN ('public','experiences_api') AND has_schema_privilege(client,n.oid,'USAGE'))
 OR (n.nspname NOT IN ('public','dojo','experiences_api','experiences_private') AND
 (has_schema_privilege(lcs,n.oid,'USAGE') OR has_schema_privilege(postal,n.oid,'USAGE')))))
 AND has_schema_privilege(client,'experiences_api','USAGE')
 AND NOT EXISTS(SELECT FROM pg_namespace n CROSS JOIN LATERAL aclexplode(n.nspacl) a
 WHERE nspname IN ('experiences_api','experiences_private') AND a.grantee<>nspowner AND
 (a.is_grantable OR a.privilege_type<>'USAGE' OR (a.grantee NOT IN (lcs,postal) AND (a.grantee<>client OR nspname<>'experiences_api'))))
 AND NOT EXISTS(SELECT FROM pg_shdepend WHERE refclassid='pg_authid'::regclass AND refobjid=client
 AND dbid IN (0,(SELECT oid FROM pg_database WHERE datname=current_database()))
 AND NOT (deptype='a' AND objsubid=0 AND ((classid='pg_namespace'::regclass AND objid='experiences_api'::regnamespace)
 OR (classid='pg_proc'::regclass AND objid IN (SELECT oid FROM actual WHERE nspname='experiences_api')))))
 AND NOT EXISTS(SELECT FROM pg_class c JOIN pg_namespace n ON c.relnamespace=n.oid WHERE
 ((nspname='dojo' AND left(c.relname,3)='xp_') OR nspname='experiences_private') AND
 (c.relowner<>'tullyelly_admin'::regrole OR c.relrowsecurity OR EXISTS(SELECT FROM pg_trigger WHERE tgrelid=c.oid AND NOT tgisinternal
 AND NOT (nspname='experiences_private' AND tgname IN ('drain_operation','drain_group') AND tgenabled='O'
 AND tgfoid=(SELECT oid FROM actual WHERE proname='drain_v1')))))
 AND (SELECT count(*) FROM pg_trigger WHERE tgfoid=(SELECT oid FROM actual WHERE proname='drain_v1') AND tgenabled='O')=2
 AND (SELECT array_agg(privilege ORDER BY privilege COLLATE "C")=ARRAY[
'experiences_lcs_owner:dojo.xp_answer::INSERT',
'experiences_lcs_owner:dojo.xp_answer:code:SELECT',
'experiences_lcs_owner:dojo.xp_answer:opinion:SELECT',
'experiences_lcs_owner:dojo.xp_answer:revision:SELECT',
'experiences_lcs_owner:dojo.xp_answer:value:SELECT',
'experiences_lcs_owner:dojo.xp_event:actor:INSERT',
'experiences_lcs_owner:dojo.xp_event:id:SELECT',
'experiences_lcs_owner:dojo.xp_event:kind:INSERT',
'experiences_lcs_owner:dojo.xp_event:occurred_on:INSERT',
'experiences_lcs_owner:dojo.xp_event:occurred_on:SELECT',
'experiences_lcs_owner:dojo.xp_event:stop:INSERT',
'experiences_lcs_owner:dojo.xp_event:stop:SELECT',
'experiences_lcs_owner:dojo.xp_event:subject:INSERT',
'experiences_lcs_owner:dojo.xp_event:subject:SELECT',
'experiences_lcs_owner:dojo.xp_event:withdrawn_at:SELECT',
'experiences_lcs_owner:dojo.xp_lcs_receipt::SELECT',
'experiences_lcs_owner:dojo.xp_lcs_receipt:digest:INSERT',
'experiences_lcs_owner:dojo.xp_lcs_receipt:request_id:INSERT',
'experiences_lcs_owner:dojo.xp_lcs_receipt:response:INSERT',
'experiences_lcs_owner:dojo.xp_lot:id:SELECT',
'experiences_lcs_owner:dojo.xp_lot:lot_key:INSERT',
'experiences_lcs_owner:dojo.xp_lot:lot_key:SELECT',
'experiences_lcs_owner:dojo.xp_lot:quantity:INSERT',
'experiences_lcs_owner:dojo.xp_lot:quantity:SELECT',
'experiences_lcs_owner:dojo.xp_lot:visit:INSERT',
'experiences_lcs_owner:dojo.xp_lot:visit:SELECT',
'experiences_lcs_owner:dojo.xp_opinion:event:INSERT',
'experiences_lcs_owner:dojo.xp_opinion:event:SELECT',
'experiences_lcs_owner:dojo.xp_opinion:id:SELECT',
'experiences_lcs_owner:dojo.xp_opinion:kind:INSERT',
'experiences_lcs_owner:dojo.xp_opinion:reviewer:INSERT',
'experiences_lcs_owner:dojo.xp_opinion:reviewer:SELECT',
'experiences_lcs_owner:dojo.xp_opinion:subject:INSERT',
'experiences_lcs_owner:dojo.xp_reviewer:id:SELECT',
'experiences_lcs_owner:dojo.xp_reviewer:identity_kind:SELECT',
'experiences_lcs_owner:dojo.xp_revision:actor:INSERT',
'experiences_lcs_owner:dojo.xp_revision:answer_code:INSERT',
'experiences_lcs_owner:dojo.xp_revision:answer_version:INSERT',
'experiences_lcs_owner:dojo.xp_revision:effective_on:INSERT',
'experiences_lcs_owner:dojo.xp_revision:effective_on:SELECT',
'experiences_lcs_owner:dojo.xp_revision:kind:INSERT',
'experiences_lcs_owner:dojo.xp_revision:opinion:INSERT',
'experiences_lcs_owner:dojo.xp_revision:opinion:SELECT',
'experiences_lcs_owner:dojo.xp_revision:revision:INSERT',
'experiences_lcs_owner:dojo.xp_revision:revision:SELECT',
'experiences_lcs_owner:dojo.xp_revision:score:INSERT',
'experiences_lcs_owner:dojo.xp_revision:score:SELECT',
'experiences_lcs_owner:dojo.xp_shop_report::INSERT',
'experiences_lcs_owner:dojo.xp_shop_report::SELECT',
'experiences_lcs_owner:dojo.xp_subject:id:SELECT',
'experiences_lcs_owner:dojo.xp_subject:id:UPDATE',
'experiences_lcs_owner:dojo.xp_subject:kind:SELECT',
'experiences_lcs_owner:dojo.xp_subject:retired_at:SELECT',
'experiences_lcs_owner:dojo.xp_visit:day:INSERT',
'experiences_lcs_owner:dojo.xp_visit:day:SELECT',
'experiences_lcs_owner:dojo.xp_visit:event:INSERT',
'experiences_lcs_owner:dojo.xp_visit:event:SELECT',
'experiences_lcs_owner:dojo.xp_visit:subject:INSERT',
'experiences_lcs_owner:dojo.xp_visit:subject:SELECT',
'experiences_lcs_owner:experiences_private.audit::SELECT',
'experiences_lcs_owner:experiences_private.audit:approval:INSERT',
'experiences_lcs_owner:experiences_private.audit:event:INSERT',
'experiences_lcs_owner:experiences_private.audit:fingerprint:INSERT',
'experiences_lcs_owner:experiences_private.audit:operation:INSERT',
'experiences_lcs_owner:experiences_private.audit:request_id:INSERT',
'experiences_lcs_owner:experiences_private.enrollment::SELECT',
'experiences_lcs_owner:experiences_private.enrollment:singleton:UPDATE',
'experiences_lcs_owner:experiences_private.operation::SELECT',
'experiences_lcs_owner:experiences_private.operation:operation:UPDATE',
'experiences_postal_owner:dojo.tcdb_trade:id:SELECT',
'experiences_postal_owner:dojo.tcdb_trade:id:UPDATE',
'experiences_postal_owner:dojo.tcdb_trade:trade_id:SELECT',
'experiences_postal_owner:dojo.xp_answer::INSERT',
'experiences_postal_owner:dojo.xp_answer:code:SELECT',
'experiences_postal_owner:dojo.xp_answer:opinion:SELECT',
'experiences_postal_owner:dojo.xp_answer:revision:SELECT',
'experiences_postal_owner:dojo.xp_answer:value:SELECT',
'experiences_postal_owner:dojo.xp_event:actor:INSERT',
'experiences_postal_owner:dojo.xp_event:id:SELECT',
'experiences_postal_owner:dojo.xp_event:kind:INSERT',
'experiences_postal_owner:dojo.xp_event:occurred_on:INSERT',
'experiences_postal_owner:dojo.xp_event:occurred_on:SELECT',
'experiences_postal_owner:dojo.xp_event:stop:INSERT',
'experiences_postal_owner:dojo.xp_event:stop:SELECT',
'experiences_postal_owner:dojo.xp_event:subject:INSERT',
'experiences_postal_owner:dojo.xp_event:subject:SELECT',
'experiences_postal_owner:dojo.xp_event:withdrawn_at:SELECT',
'experiences_postal_owner:dojo.xp_office:state:SELECT',
'experiences_postal_owner:dojo.xp_office:subject:SELECT',
'experiences_postal_owner:dojo.xp_office:subject:UPDATE',
'experiences_postal_owner:dojo.xp_opinion:event:INSERT',
'experiences_postal_owner:dojo.xp_opinion:event:SELECT',
'experiences_postal_owner:dojo.xp_opinion:id:SELECT',
'experiences_postal_owner:dojo.xp_opinion:kind:INSERT',
'experiences_postal_owner:dojo.xp_opinion:reviewer:INSERT',
'experiences_postal_owner:dojo.xp_opinion:reviewer:SELECT',
'experiences_postal_owner:dojo.xp_opinion:subject:INSERT',
'experiences_postal_owner:dojo.xp_postal:day:INSERT',
'experiences_postal_owner:dojo.xp_postal:day:SELECT',
'experiences_postal_owner:dojo.xp_postal:event:INSERT',
'experiences_postal_owner:dojo.xp_postal:event:SELECT',
'experiences_postal_owner:dojo.xp_postal:subject:INSERT',
'experiences_postal_owner:dojo.xp_postal:subject:SELECT',
'experiences_postal_owner:dojo.xp_postal_receipt::SELECT',
'experiences_postal_owner:dojo.xp_postal_receipt:digest:INSERT',
'experiences_postal_owner:dojo.xp_postal_receipt:request_id:INSERT',
'experiences_postal_owner:dojo.xp_postal_receipt:response:INSERT',
'experiences_postal_owner:dojo.xp_postal_trade:trade:INSERT',
'experiences_postal_owner:dojo.xp_postal_trade:trade:SELECT',
'experiences_postal_owner:dojo.xp_postal_trade:visit:INSERT',
'experiences_postal_owner:dojo.xp_postal_trade:visit:SELECT',
'experiences_postal_owner:dojo.xp_reviewer:id:SELECT',
'experiences_postal_owner:dojo.xp_reviewer:identity_kind:SELECT',
'experiences_postal_owner:dojo.xp_revision:actor:INSERT',
'experiences_postal_owner:dojo.xp_revision:answer_code:INSERT',
'experiences_postal_owner:dojo.xp_revision:answer_version:INSERT',
'experiences_postal_owner:dojo.xp_revision:effective_on:INSERT',
'experiences_postal_owner:dojo.xp_revision:effective_on:SELECT',
'experiences_postal_owner:dojo.xp_revision:kind:INSERT',
'experiences_postal_owner:dojo.xp_revision:opinion:INSERT',
'experiences_postal_owner:dojo.xp_revision:opinion:SELECT',
'experiences_postal_owner:dojo.xp_revision:revision:INSERT',
'experiences_postal_owner:dojo.xp_revision:revision:SELECT',
'experiences_postal_owner:dojo.xp_revision:score:INSERT',
'experiences_postal_owner:dojo.xp_revision:score:SELECT',
'experiences_postal_owner:dojo.xp_revision:verdict:INSERT',
'experiences_postal_owner:dojo.xp_revision:verdict:SELECT',
'experiences_postal_owner:dojo.xp_subject:canonical:SELECT',
'experiences_postal_owner:dojo.xp_subject:id:SELECT',
'experiences_postal_owner:dojo.xp_subject:id:UPDATE',
'experiences_postal_owner:dojo.xp_subject:kind:SELECT',
'experiences_postal_owner:dojo.xp_subject:retired_at:SELECT',
'experiences_postal_owner:dojo.xp_trade:subject:SELECT',
'experiences_postal_owner:dojo.xp_trade:subject:UPDATE',
'experiences_postal_owner:dojo.xp_trade:trade_pk:SELECT',
'experiences_postal_owner:experiences_private.audit::SELECT',
'experiences_postal_owner:experiences_private.audit:approval:INSERT',
'experiences_postal_owner:experiences_private.audit:event:INSERT',
'experiences_postal_owner:experiences_private.audit:fingerprint:INSERT',
'experiences_postal_owner:experiences_private.audit:operation:INSERT',
'experiences_postal_owner:experiences_private.audit:request_id:INSERT',
'experiences_postal_owner:experiences_private.enrollment::SELECT',
'experiences_postal_owner:experiences_private.enrollment:singleton:UPDATE',
'experiences_postal_owner:experiences_private.operation::SELECT',
'experiences_postal_owner:experiences_private.operation:operation:UPDATE'
 ] AND bool_and(grantor='tullyelly_admin'::regrole AND NOT is_grantable) FROM grants)
 AND (SELECT count(*)=12 AND count(a.oid)=12 AND count(e.signature)=12 AND bool_and(
 a.proowner=e.owner_id AND a.prosecdef=(a.nspname='experiences_api')
 AND a.prolang=(SELECT oid FROM pg_language WHERE lanname='plpgsql')
 AND a.proconfig IS NOT DISTINCT FROM ARRAY['search_path=pg_catalog, pg_temp']
 AND a.prokind='f' AND a.provolatile='v' AND a.proparallel='u' AND NOT a.proleakproof
 AND encode(sha256(convert_to(a.prosrc,'UTF8')),'hex') IN (e.lf,e.crlf)
 AND a.proacl IS NOT NULL AND has_function_privilege(client,a.oid,'EXECUTE')=(a.nspname='experiences_api')
 AND NOT EXISTS(SELECT FROM aclexplode(a.proacl) x WHERE x.grantee<>a.proowner AND (x.is_grantable OR
 CASE a.nspname WHEN 'experiences_api' THEN x.grantee<>client
 WHEN 'experiences_private' THEN a.proname<>'guard_v1' OR x.grantee NOT IN(lcs,postal)
 ELSE CASE a.proname WHEN 'xp_lcs_save_v1' THEN x.grantee NOT IN(lcs,'xp_lcs_owner'::regrole)
 ELSE x.grantee<>postal END END)))
 FROM expected e FULL JOIN actual a USING(signature)) AS verified FROM roles) IS DISTINCT FROM true THEN RAISE EXCEPTION 'Unexpected catalog, grants, memberships or function bodies'; END IF;
END $profile$;

DO $check$
BEGIN
 IF (SELECT encode(sha256(convert_to(coalesce(jsonb_agg(jsonb_build_object(
 'schema',n.nspname,'name',p.proname,'oid',p.oid::integer,'args',p.proargtypes::text,
 'returns',p.prorettype::integer,'owner',pg_get_userbyid(p.proowner),'definer',p.prosecdef,
 'config',p.proconfig,'body',encode(sha256(convert_to(p.prosrc,'UTF8')),'hex'),
 'execute',has_function_privilege('bricks_routine_owner',p.oid,'EXECUTE'),
 'direct',coalesce((SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl WHERE acl.grantee=(SELECT oid FROM pg_roles WHERE rolname='bricks_routine_owner')),'[]'::jsonb)
 ) ORDER BY n.nspname,p.oid),'[]'::jsonb)::text,'UTF8')),'hex') AS hash
 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
 WHERE n.nspname IN ('dojo','auth')) IS DISTINCT FROM (CASE current_setting('neon.branch_id',true)
 WHEN 'br-crimson-fog-ae22ws22' THEN '6b9f29db5b52cf4889604ae5b0843314316928f65f3a3549ea65fe6460db1f30'
 WHEN 'br-withered-snow-aea0yck6' THEN '6b9f29db5b52cf4889604ae5b0843314316928f65f3a3549ea65fe6460db1f30' END) THEN
 RAISE EXCEPTION '126 bricks dependency mismatch'; END IF;
 IF NOT EXISTS(SELECT FROM pg_auth_members WHERE member=current_user::regrole AND roleid='bricks_routine_owner'::regrole AND admin_option AND NOT inherit_option AND NOT set_option)
 OR EXISTS(SELECT FROM pg_auth_members WHERE member=current_user::regrole AND roleid='bricks_routine_owner'::regrole AND (grantor=current_user::regrole OR inherit_option OR set_option))
 OR NOT has_schema_privilege(current_user,'automation_private','CREATE')
 OR NOT EXISTS(SELECT FROM pg_proc WHERE oid='automation_private.issues_v1(name)'::regprocedure AND
 (SELECT array_agg(a.grantee::regrole::text ORDER BY a.grantee::regrole::text COLLATE "C") FROM aclexplode(proacl) a
 WHERE NOT a.is_grantable AND a.grantor=proowner) = ARRAY['bricks_routine_owner','neondb_owner','tullyelly_admin'] AND cardinality(proacl)=3)
 THEN RAISE EXCEPTION '126 bricks operator or guard ACL mismatch'; END IF;
END $check$;
DO $check$
BEGIN
 IF (SELECT encode(sha256(convert_to(coalesce(jsonb_agg(jsonb_build_object(
 'schema',n.nspname,'name',p.proname,'oid',p.oid::integer,'args',p.proargtypes::text,
 'returns',p.prorettype::integer,'owner',pg_get_userbyid(p.proowner),'definer',p.prosecdef,
 'config',p.proconfig,'body',encode(sha256(convert_to(p.prosrc,'UTF8')),'hex'),
 'execute',has_function_privilege('cardattack_routine_owner',p.oid,'EXECUTE'),
 'direct',coalesce((SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl WHERE acl.grantee=(SELECT oid FROM pg_roles WHERE rolname='cardattack_routine_owner')),'[]'::jsonb)
 ) ORDER BY n.nspname,p.oid),'[]'::jsonb)::text,'UTF8')),'hex') AS hash
 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
 WHERE n.nspname IN ('dojo','auth')) IS DISTINCT FROM (CASE current_setting('neon.branch_id',true)
 WHEN 'br-crimson-fog-ae22ws22' THEN '6b9f29db5b52cf4889604ae5b0843314316928f65f3a3549ea65fe6460db1f30'
 WHEN 'br-withered-snow-aea0yck6' THEN '6b9f29db5b52cf4889604ae5b0843314316928f65f3a3549ea65fe6460db1f30' END) THEN
 RAISE EXCEPTION '126 cardattack dependency mismatch'; END IF;
 IF NOT EXISTS(SELECT FROM pg_auth_members WHERE member=current_user::regrole AND roleid='cardattack_routine_owner'::regrole AND admin_option AND NOT inherit_option AND NOT set_option)
 OR EXISTS(SELECT FROM pg_auth_members WHERE member=current_user::regrole AND roleid='cardattack_routine_owner'::regrole AND (grantor=current_user::regrole OR inherit_option OR set_option))
 OR NOT has_schema_privilege(current_user,'cardattack_private','CREATE')
 OR NOT EXISTS(SELECT FROM pg_proc WHERE oid='cardattack_private.issues_v1(name)'::regprocedure AND
 (SELECT array_agg(a.grantee::regrole::text ORDER BY a.grantee::regrole::text COLLATE "C") FROM aclexplode(proacl) a
 WHERE NOT a.is_grantable AND a.grantor=proowner) = ARRAY['cardattack_routine_owner','neondb_owner','tullyelly_admin'] AND cardinality(proacl)=3)
 THEN RAISE EXCEPTION '126 cardattack operator or guard ACL mismatch'; END IF;
END $check$;
DO $routines$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='automation_private' AND proc.proname='issues_v1' AND proc.proargtypes::text='19' AND proc.prorettype=1009 AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('17e5568ddf083a4b6a9aa2f865f30d21552af0d2b804cf2a3a5e9f874a507bd9','cd643027c836b0cf7c6f81d86caeb990f3a2c2dfd680557f33ec9a556b5aa7f2') AND pg_get_userbyid(proc.proowner)='bricks_routine_owner' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: automation_private.issues_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='automation_private' AND proc.proname='authorize_v1' AND proc.proargtypes::text='16' AND proc.prorettype=2950 AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('c007a986dbb24718239122214804051d27e626ec0a1774369d392c823c4fee80','d7cb998416488036c0e2d705419c77ff7637ca20080068e9958a15c84f28658e') AND pg_get_userbyid(proc.proowner)='bricks_routine_owner' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: automation_private.authorize_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='automation_api' AND proc.proname='health_v1' AND proc.proargtypes::text='' AND proc.prorettype=3802 AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('4eb4d48db7ac0f61c3dcaa894a52d2d2be060021501a14052296740741ba1e71','d47c216157e0cf651e608ceda01cebeaf0f0a6c33ac46cf2af6e49a54e17ef22') AND pg_get_userbyid(proc.proowner)='bricks_routine_owner' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: automation_api.health_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='automation_api' AND proc.proname='commit_check_v1' AND proc.proargtypes::text='' AND proc.prorettype=3802 AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('6511e0431998373cf9a16291ea84d771b48966a7771e08303128d94ea875dead','97455342364d4a69201651a30091c44b52228df54c44d2ac3b16a536a0585a58') AND pg_get_userbyid(proc.proowner)='bricks_routine_owner' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: automation_api.commit_check_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='automation_api' AND proc.proname='bricks_read_v1' AND proc.proargtypes::text='25 1082 2950' AND proc.prorettype=3802 AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('a4f6bac9b83878eb502ccb799ee9d85edea9de0eb7ea9a36d6bdc8cdb658a13a','cd63c5aa1f306b8b0cac78b27aff38d3d02320a0de8cac4b253712cdd34aeffa') AND pg_get_userbyid(proc.proowner)='bricks_routine_owner' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: automation_api.bricks_read_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='automation_api' AND proc.proname='bricks_save_v1' AND proc.proargtypes::text='2950 3802' AND proc.prorettype=3802 AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('ee8571a8ad6ca8930889300a71c1bacb6154817a34b7cd8d38e766a5821c173b','32cd4bcd01cbee16fb7aee10a84a1221bc0897b67511fe2b287cc3b26202706a') AND pg_get_userbyid(proc.proowner)='bricks_routine_owner' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: automation_api.bricks_save_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='automation_api' AND proc.proname='development_verify_v1' AND proc.proargtypes::text='' AND proc.prorettype=3802 AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('5b1e78246a8bbfca4c73dc3a038f60918eb58e4fcb5d57482ce3ab4fb868f192','a33df06b927219c5e0bc850163435c499ef9db1eff284ed25cbfed66e5c62e72') AND pg_get_userbyid(proc.proowner)='bricks_routine_owner' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: automation_api.development_verify_v1'; END IF;
 IF (SELECT count(*) FROM pg_proc proc JOIN pg_namespace namespace ON namespace.oid=proc.pronamespace WHERE namespace.nspname IN ('automation_api','automation_private'))<>7 OR EXISTS(SELECT 1 FROM pg_proc proc JOIN pg_namespace namespace ON namespace.oid=proc.pronamespace CROSS JOIN LATERAL aclexplode(coalesce(proc.proacl,acldefault('f',proc.proowner))) acl WHERE namespace.nspname IN ('automation_api','automation_private') AND acl.grantee=0) THEN RAISE EXCEPTION 'routine surface drift'; END IF;
END $routines$;
DO $routines$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='cardattack_private' AND proc.proname='issues_v1' AND proc.proargtypes::text='19' AND proc.prorettype=1009 AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('6af80b8d634963a1d7002f464033b20dbe017dfb61d0da77014fb2ead4d81ea0','e9839efaf87b5cb18bf0a652f52809b8533e708ea5b79eeb3797b698f947ae7f') AND pg_get_userbyid(proc.proowner)='cardattack_routine_owner' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: cardattack_private.issues_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='cardattack_private' AND proc.proname='valid_claim_v1' AND proc.proargtypes::text='3802' AND proc.prorettype=16 AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('a13e427934ef0c77f1f4c946f77e795f79a651a580074e77436be2b6084db26f','bbf50384982ebfccbc596bebc88c661d64ccbcd38e84fdf2c9586ad97e90639b') AND pg_get_userbyid(proc.proowner)='cardattack_routine_owner' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: cardattack_private.valid_claim_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='cardattack_private' AND proc.proname='authorize_v1' AND proc.proargtypes::text='16' AND proc.prorettype=2950 AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('3feff3b944f851a483fe40cce2a79440612ceba8989566242d9c1b68b2af0ee6','ef66af51315d61db36f6419156afd2e7dc6525839db94a447cdf080f45679886') AND pg_get_userbyid(proc.proowner)='cardattack_routine_owner' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: cardattack_private.authorize_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='cardattack_api' AND proc.proname='health_v1' AND proc.proargtypes::text='' AND proc.prorettype=3802 AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('8208969b6a780f2b3ecafdf24176dcef00682d1ee367576a814b6b59d6a40914','7ec38400fecc35aa74bf9c1a9fae842e7cca56d58a01a0b211d69facc8af8635') AND pg_get_userbyid(proc.proowner)='cardattack_routine_owner' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: cardattack_api.health_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='cardattack_api' AND proc.proname='commit_check_v1' AND proc.proargtypes::text='' AND proc.prorettype=3802 AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('c85b5ead0d9e41efaa25e22c44fb20d47e8a43be1fd01745f5c3ab945f8dbfb9','6c57cd7f32c4187d708ca58b30fefdbf3135dfea9a13620e90fdd316cc1c68dd') AND pg_get_userbyid(proc.proowner)='cardattack_routine_owner' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: cardattack_api.commit_check_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='cardattack_api' AND proc.proname='memberships_read_v1' AND proc.proargtypes::text='2950' AND proc.prorettype=3802 AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('9a369608f6cad331fcff85ba0603e8217d372b2ce17c7f53afa668560119d682','df47ffaab917b4551c9f3516adcb9703a8338caecc5babcf0296d42534177465') AND pg_get_userbyid(proc.proowner)='cardattack_routine_owner' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: cardattack_api.memberships_read_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='cardattack_api' AND proc.proname='memberships_add_v1' AND proc.proargtypes::text='2950 3802' AND proc.prorettype=3802 AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('cb36b9ab1a846511c1ea514ce86643548c93288fc88390e868c10808265be138','a621a429599495bfddc549de84e2869bc8b314794d4d8d66ab4b9139f114491d') AND pg_get_userbyid(proc.proowner)='cardattack_routine_owner' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: cardattack_api.memberships_add_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='cardattack_api' AND proc.proname='development_verify_v1' AND proc.proargtypes::text='' AND proc.prorettype=3802 AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('6e5ca28684d9e39bfc7ac8f6cb1a3cf333abc9ed539b2b49de7b1201ce16c0bc','74dad735b1ab30c70bf6d326e3ca07e0448c80f1461f6bb71dd91944671bdad8') AND pg_get_userbyid(proc.proowner)='cardattack_routine_owner' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: cardattack_api.development_verify_v1'; END IF;
 IF (SELECT count(*) FROM pg_proc proc JOIN pg_namespace namespace ON namespace.oid=proc.pronamespace WHERE namespace.nspname IN ('cardattack_api','cardattack_private'))<>8 OR EXISTS(SELECT 1 FROM pg_proc proc JOIN pg_namespace namespace ON namespace.oid=proc.pronamespace CROSS JOIN LATERAL aclexplode(coalesce(proc.proacl,acldefault('f',proc.proowner))) acl WHERE namespace.nspname IN ('cardattack_api','cardattack_private') AND acl.grantee=0) THEN RAISE EXCEPTION 'routine surface drift'; END IF;
END $routines$;
DO $dependencies$ BEGIN
 IF NOT EXISTS(SELECT FROM (SELECT current_setting('neon.branch_id') branch, (
WITH subject AS (SELECT (select login from experiences_private.enrollment)::name AS login),
functions AS (
 SELECT jsonb_agg(jsonb_build_object(
  'schema',n.nspname,'name',p.proname,'oid',p.oid::integer,
  'args',p.proargtypes::text,'returns',p.prorettype::integer,
  'owner',pg_get_userbyid(p.proowner),'definer',p.prosecdef,
  'volatile',p.provolatile,'config',p.proconfig,
  'body',encode(sha256(convert_to(p.prosrc,'UTF8')),'hex'),
  'execute',CASE WHEN s.login IS NULL THEN EXISTS(
    SELECT 1 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl
    WHERE acl.grantee=0 AND acl.privilege_type='EXECUTE')
    ELSE has_function_privilege(s.login,p.oid,'EXECUTE') END,
  'grant',CASE WHEN s.login IS NULL THEN EXISTS(
    SELECT 1 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl
    WHERE acl.grantee=0 AND acl.privilege_type='EXECUTE' AND acl.is_grantable)
    ELSE has_function_privilege(s.login,p.oid,'EXECUTE WITH GRANT OPTION') END,
  'direct',CASE WHEN s.login IS NULL THEN '[]'::jsonb ELSE coalesce((
    SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
    FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl
    WHERE acl.grantee=(SELECT oid FROM pg_roles WHERE rolname=s.login)), '[]'::jsonb) END
 ) ORDER BY n.nspname,p.oid) AS value
 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace CROSS JOIN subject s
 WHERE n.nspname IN ('pg_catalog','information_schema')
),
databases AS (
 SELECT jsonb_agg(jsonb_build_object('name',d.datname,'owner',pg_get_userbyid(d.datdba),
  'permissions',(SELECT jsonb_agg(jsonb_build_array(privilege,
    CASE WHEN s.login IS NULL THEN EXISTS(
      SELECT 1 FROM aclexplode(coalesce(d.datacl,acldefault('d',d.datdba))) acl
      WHERE acl.grantee=0 AND acl.privilege_type=privilege)
    ELSE has_database_privilege(s.login,d.oid,privilege) END,
    CASE WHEN s.login IS NULL THEN EXISTS(
      SELECT 1 FROM aclexplode(coalesce(d.datacl,acldefault('d',d.datdba))) acl
      WHERE acl.grantee=0 AND acl.privilege_type=privilege AND acl.is_grantable)
    ELSE has_database_privilege(s.login,d.oid,privilege||' WITH GRANT OPTION') END
  ) ORDER BY privilege) FROM unnest(ARRAY['CONNECT','TEMPORARY','CREATE']) privilege),
  'direct',CASE WHEN s.login IS NULL THEN '[]'::jsonb ELSE coalesce((
    SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
    FROM aclexplode(coalesce(d.datacl,acldefault('d',d.datdba))) acl
    WHERE acl.grantee=(SELECT oid FROM pg_roles WHERE rolname=s.login)
    -- A duplicate explicit target CONNECT is part of the existing operation grant.
      AND NOT(d.datname='tullyelly_db' AND acl.privilege_type='CONNECT' AND NOT acl.is_grantable)
  ), '[]'::jsonb) END
 ) ORDER BY d.datname) AS value
 FROM pg_database d CROSS JOIN subject s WHERE d.datallowconn
),
schemas AS (
 SELECT jsonb_agg(jsonb_build_object('name',n.nspname,'owner',pg_get_userbyid(n.nspowner),
  'permissions',(SELECT jsonb_agg(jsonb_build_array(privilege,
    CASE WHEN s.login IS NULL THEN EXISTS(
      SELECT 1 FROM aclexplode(coalesce(n.nspacl,acldefault('n',n.nspowner))) acl
      WHERE acl.grantee=0 AND acl.privilege_type=privilege)
    ELSE has_schema_privilege(s.login,n.oid,privilege) END,
    CASE WHEN s.login IS NULL THEN EXISTS(
      SELECT 1 FROM aclexplode(coalesce(n.nspacl,acldefault('n',n.nspowner))) acl
      WHERE acl.grantee=0 AND acl.privilege_type=privilege AND acl.is_grantable)
    ELSE has_schema_privilege(s.login,n.oid,privilege||' WITH GRANT OPTION') END
  ) ORDER BY privilege) FROM unnest(ARRAY['USAGE','CREATE']) privilege),
  'direct',CASE WHEN s.login IS NULL THEN '[]'::jsonb ELSE coalesce((
    SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
    FROM aclexplode(coalesce(n.nspacl,acldefault('n',n.nspowner))) acl
    WHERE acl.grantee=(SELECT oid FROM pg_roles WHERE rolname=s.login)
  ), '[]'::jsonb) END
 ) ORDER BY n.nspname) AS value
 FROM pg_namespace n CROSS JOIN subject s
 WHERE n.nspname IN ('pg_catalog','information_schema','public')
),
relations AS (
 SELECT jsonb_agg(jsonb_build_object('schema',n.nspname,'name',c.relname,
  'kind',c.relkind,'owner',pg_get_userbyid(c.relowner),
  'public',coalesce((SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
    FROM aclexplode(coalesce(c.relacl,acldefault(CASE WHEN c.relkind='S' THEN 's'::"char" ELSE 'r'::"char" END,c.relowner))) acl WHERE acl.grantee=0),'[]'::jsonb),
  'direct',CASE WHEN s.login IS NULL THEN '[]'::jsonb ELSE coalesce((
    SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
    FROM aclexplode(coalesce(c.relacl,acldefault(CASE WHEN c.relkind='S' THEN 's'::"char" ELSE 'r'::"char" END,c.relowner))) acl
    WHERE acl.grantee=(SELECT oid FROM pg_roles WHERE rolname=s.login)
  ),'[]'::jsonb) END,
  'columns',coalesce((SELECT jsonb_agg(jsonb_build_array(a.attname,
    (SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable,acl.grantee=0) ORDER BY acl.privilege_type,acl.grantee)
     FROM aclexplode(a.attacl) acl WHERE acl.grantee=0 OR acl.grantee=(SELECT oid FROM pg_roles WHERE rolname=s.login))) ORDER BY a.attnum)
    FROM pg_attribute a WHERE a.attrelid=c.oid AND a.attnum>0 AND NOT a.attisdropped AND a.attacl IS NOT NULL),'[]'::jsonb)
 ) ORDER BY n.nspname,c.relname) AS value
 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace CROSS JOIN subject s
 WHERE n.nspname IN ('pg_catalog','information_schema') AND c.relkind IN ('r','p','v','m','f','S')
)
SELECT encode(sha256(convert_to(jsonb_build_object(
 'major',current_setting('server_version_num')::integer/10000,
 'functions',functions.value,'databases',databases.value,
 'schemas',schemas.value,'relations',relations.value)::text,'UTF8')),'hex') AS hash
FROM functions,databases,schemas,relations) native,(
WITH subject AS (SELECT 'experiences_lcs_owner'::name AS login),
functions AS (
 SELECT jsonb_agg(jsonb_build_object(
  'schema',n.nspname,'name',p.proname,'oid',p.oid::integer,
  'args',p.proargtypes::text,'returns',p.prorettype::integer,
  'owner',pg_get_userbyid(p.proowner),'definer',p.prosecdef,
  'volatile',p.provolatile,'config',p.proconfig,
  'body',encode(sha256(convert_to(p.prosrc,'UTF8')),'hex'),
  'execute',CASE WHEN s.login IS NULL THEN EXISTS(
    SELECT 1 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl
    WHERE acl.grantee=0 AND acl.privilege_type='EXECUTE')
    ELSE has_function_privilege(s.login,p.oid,'EXECUTE') END,
  'grant',CASE WHEN s.login IS NULL THEN EXISTS(
    SELECT 1 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl
    WHERE acl.grantee=0 AND acl.privilege_type='EXECUTE' AND acl.is_grantable)
    ELSE has_function_privilege(s.login,p.oid,'EXECUTE WITH GRANT OPTION') END,
  'direct',CASE WHEN s.login IS NULL THEN '[]'::jsonb ELSE coalesce((
    SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
    FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl
    WHERE acl.grantee=(SELECT oid FROM pg_roles WHERE rolname=s.login)), '[]'::jsonb) END
 ) ORDER BY n.nspname,p.oid) AS value
 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace CROSS JOIN subject s
 WHERE n.nspname IN ('pg_catalog','information_schema')
),
databases AS (
 SELECT jsonb_agg(jsonb_build_object('name',d.datname,'owner',pg_get_userbyid(d.datdba),
  'permissions',(SELECT jsonb_agg(jsonb_build_array(privilege,
    CASE WHEN s.login IS NULL THEN EXISTS(
      SELECT 1 FROM aclexplode(coalesce(d.datacl,acldefault('d',d.datdba))) acl
      WHERE acl.grantee=0 AND acl.privilege_type=privilege)
    ELSE has_database_privilege(s.login,d.oid,privilege) END,
    CASE WHEN s.login IS NULL THEN EXISTS(
      SELECT 1 FROM aclexplode(coalesce(d.datacl,acldefault('d',d.datdba))) acl
      WHERE acl.grantee=0 AND acl.privilege_type=privilege AND acl.is_grantable)
    ELSE has_database_privilege(s.login,d.oid,privilege||' WITH GRANT OPTION') END
  ) ORDER BY privilege) FROM unnest(ARRAY['CONNECT','TEMPORARY','CREATE']) privilege),
  'direct',CASE WHEN s.login IS NULL THEN '[]'::jsonb ELSE coalesce((
    SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
    FROM aclexplode(coalesce(d.datacl,acldefault('d',d.datdba))) acl
    WHERE acl.grantee=(SELECT oid FROM pg_roles WHERE rolname=s.login)
    -- A duplicate explicit target CONNECT is part of the existing operation grant.
      AND NOT(d.datname='tullyelly_db' AND acl.privilege_type='CONNECT' AND NOT acl.is_grantable)
  ), '[]'::jsonb) END
 ) ORDER BY d.datname) AS value
 FROM pg_database d CROSS JOIN subject s WHERE d.datallowconn
),
schemas AS (
 SELECT jsonb_agg(jsonb_build_object('name',n.nspname,'owner',pg_get_userbyid(n.nspowner),
  'permissions',(SELECT jsonb_agg(jsonb_build_array(privilege,
    CASE WHEN s.login IS NULL THEN EXISTS(
      SELECT 1 FROM aclexplode(coalesce(n.nspacl,acldefault('n',n.nspowner))) acl
      WHERE acl.grantee=0 AND acl.privilege_type=privilege)
    ELSE has_schema_privilege(s.login,n.oid,privilege) END,
    CASE WHEN s.login IS NULL THEN EXISTS(
      SELECT 1 FROM aclexplode(coalesce(n.nspacl,acldefault('n',n.nspowner))) acl
      WHERE acl.grantee=0 AND acl.privilege_type=privilege AND acl.is_grantable)
    ELSE has_schema_privilege(s.login,n.oid,privilege||' WITH GRANT OPTION') END
  ) ORDER BY privilege) FROM unnest(ARRAY['USAGE','CREATE']) privilege),
  'direct',CASE WHEN s.login IS NULL THEN '[]'::jsonb ELSE coalesce((
    SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
    FROM aclexplode(coalesce(n.nspacl,acldefault('n',n.nspowner))) acl
    WHERE acl.grantee=(SELECT oid FROM pg_roles WHERE rolname=s.login)
  ), '[]'::jsonb) END
 ) ORDER BY n.nspname) AS value
 FROM pg_namespace n CROSS JOIN subject s
 WHERE n.nspname IN ('pg_catalog','information_schema','public')
),
relations AS (
 SELECT jsonb_agg(jsonb_build_object('schema',n.nspname,'name',c.relname,
  'kind',c.relkind,'owner',pg_get_userbyid(c.relowner),
  'public',coalesce((SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
    FROM aclexplode(coalesce(c.relacl,acldefault(CASE WHEN c.relkind='S' THEN 's'::"char" ELSE 'r'::"char" END,c.relowner))) acl WHERE acl.grantee=0),'[]'::jsonb),
  'direct',CASE WHEN s.login IS NULL THEN '[]'::jsonb ELSE coalesce((
    SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
    FROM aclexplode(coalesce(c.relacl,acldefault(CASE WHEN c.relkind='S' THEN 's'::"char" ELSE 'r'::"char" END,c.relowner))) acl
    WHERE acl.grantee=(SELECT oid FROM pg_roles WHERE rolname=s.login)
  ),'[]'::jsonb) END,
  'columns',coalesce((SELECT jsonb_agg(jsonb_build_array(a.attname,
    (SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable,acl.grantee=0) ORDER BY acl.privilege_type,acl.grantee)
     FROM aclexplode(a.attacl) acl WHERE acl.grantee=0 OR acl.grantee=(SELECT oid FROM pg_roles WHERE rolname=s.login))) ORDER BY a.attnum)
    FROM pg_attribute a WHERE a.attrelid=c.oid AND a.attnum>0 AND NOT a.attisdropped AND a.attacl IS NOT NULL),'[]'::jsonb)
 ) ORDER BY n.nspname,c.relname) AS value
 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace CROSS JOIN subject s
 WHERE n.nspname IN ('pg_catalog','information_schema') AND c.relkind IN ('r','p','v','m','f','S')
)
SELECT encode(sha256(convert_to(jsonb_build_object(
 'major',current_setting('server_version_num')::integer/10000,
 'functions',functions.value,'databases',databases.value,
 'schemas',schemas.value,'relations',relations.value)::text,'UTF8')),'hex') AS hash
FROM functions,databases,schemas,relations) lcs_native,(SELECT encode(sha256(convert_to(coalesce(jsonb_agg(jsonb_build_object(
 'schema',n.nspname,'name',p.proname,'oid',p.oid::integer,'args',p.proargtypes::text,
 'returns',p.prorettype::integer,'owner',pg_get_userbyid(p.proowner),'definer',p.prosecdef,
 'config',p.proconfig,'body',encode(sha256(convert_to(p.prosrc,'UTF8')),'hex'),
 'execute',has_function_privilege('experiences_lcs_owner',p.oid,'EXECUTE'),
 'direct',coalesce((SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl WHERE acl.grantee=(SELECT oid FROM pg_roles WHERE rolname='experiences_lcs_owner')),'[]'::jsonb)
 ) ORDER BY n.nspname,p.oid),'[]'::jsonb)::text,'UTF8')),'hex') AS hash
 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
 WHERE n.nspname IN ('dojo','auth')) lcs,(
WITH subject AS (SELECT 'experiences_postal_owner'::name AS login),
functions AS (
 SELECT jsonb_agg(jsonb_build_object(
  'schema',n.nspname,'name',p.proname,'oid',p.oid::integer,
  'args',p.proargtypes::text,'returns',p.prorettype::integer,
  'owner',pg_get_userbyid(p.proowner),'definer',p.prosecdef,
  'volatile',p.provolatile,'config',p.proconfig,
  'body',encode(sha256(convert_to(p.prosrc,'UTF8')),'hex'),
  'execute',CASE WHEN s.login IS NULL THEN EXISTS(
    SELECT 1 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl
    WHERE acl.grantee=0 AND acl.privilege_type='EXECUTE')
    ELSE has_function_privilege(s.login,p.oid,'EXECUTE') END,
  'grant',CASE WHEN s.login IS NULL THEN EXISTS(
    SELECT 1 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl
    WHERE acl.grantee=0 AND acl.privilege_type='EXECUTE' AND acl.is_grantable)
    ELSE has_function_privilege(s.login,p.oid,'EXECUTE WITH GRANT OPTION') END,
  'direct',CASE WHEN s.login IS NULL THEN '[]'::jsonb ELSE coalesce((
    SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
    FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl
    WHERE acl.grantee=(SELECT oid FROM pg_roles WHERE rolname=s.login)), '[]'::jsonb) END
 ) ORDER BY n.nspname,p.oid) AS value
 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace CROSS JOIN subject s
 WHERE n.nspname IN ('pg_catalog','information_schema')
),
databases AS (
 SELECT jsonb_agg(jsonb_build_object('name',d.datname,'owner',pg_get_userbyid(d.datdba),
  'permissions',(SELECT jsonb_agg(jsonb_build_array(privilege,
    CASE WHEN s.login IS NULL THEN EXISTS(
      SELECT 1 FROM aclexplode(coalesce(d.datacl,acldefault('d',d.datdba))) acl
      WHERE acl.grantee=0 AND acl.privilege_type=privilege)
    ELSE has_database_privilege(s.login,d.oid,privilege) END,
    CASE WHEN s.login IS NULL THEN EXISTS(
      SELECT 1 FROM aclexplode(coalesce(d.datacl,acldefault('d',d.datdba))) acl
      WHERE acl.grantee=0 AND acl.privilege_type=privilege AND acl.is_grantable)
    ELSE has_database_privilege(s.login,d.oid,privilege||' WITH GRANT OPTION') END
  ) ORDER BY privilege) FROM unnest(ARRAY['CONNECT','TEMPORARY','CREATE']) privilege),
  'direct',CASE WHEN s.login IS NULL THEN '[]'::jsonb ELSE coalesce((
    SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
    FROM aclexplode(coalesce(d.datacl,acldefault('d',d.datdba))) acl
    WHERE acl.grantee=(SELECT oid FROM pg_roles WHERE rolname=s.login)
    -- A duplicate explicit target CONNECT is part of the existing operation grant.
      AND NOT(d.datname='tullyelly_db' AND acl.privilege_type='CONNECT' AND NOT acl.is_grantable)
  ), '[]'::jsonb) END
 ) ORDER BY d.datname) AS value
 FROM pg_database d CROSS JOIN subject s WHERE d.datallowconn
),
schemas AS (
 SELECT jsonb_agg(jsonb_build_object('name',n.nspname,'owner',pg_get_userbyid(n.nspowner),
  'permissions',(SELECT jsonb_agg(jsonb_build_array(privilege,
    CASE WHEN s.login IS NULL THEN EXISTS(
      SELECT 1 FROM aclexplode(coalesce(n.nspacl,acldefault('n',n.nspowner))) acl
      WHERE acl.grantee=0 AND acl.privilege_type=privilege)
    ELSE has_schema_privilege(s.login,n.oid,privilege) END,
    CASE WHEN s.login IS NULL THEN EXISTS(
      SELECT 1 FROM aclexplode(coalesce(n.nspacl,acldefault('n',n.nspowner))) acl
      WHERE acl.grantee=0 AND acl.privilege_type=privilege AND acl.is_grantable)
    ELSE has_schema_privilege(s.login,n.oid,privilege||' WITH GRANT OPTION') END
  ) ORDER BY privilege) FROM unnest(ARRAY['USAGE','CREATE']) privilege),
  'direct',CASE WHEN s.login IS NULL THEN '[]'::jsonb ELSE coalesce((
    SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
    FROM aclexplode(coalesce(n.nspacl,acldefault('n',n.nspowner))) acl
    WHERE acl.grantee=(SELECT oid FROM pg_roles WHERE rolname=s.login)
  ), '[]'::jsonb) END
 ) ORDER BY n.nspname) AS value
 FROM pg_namespace n CROSS JOIN subject s
 WHERE n.nspname IN ('pg_catalog','information_schema','public')
),
relations AS (
 SELECT jsonb_agg(jsonb_build_object('schema',n.nspname,'name',c.relname,
  'kind',c.relkind,'owner',pg_get_userbyid(c.relowner),
  'public',coalesce((SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
    FROM aclexplode(coalesce(c.relacl,acldefault(CASE WHEN c.relkind='S' THEN 's'::"char" ELSE 'r'::"char" END,c.relowner))) acl WHERE acl.grantee=0),'[]'::jsonb),
  'direct',CASE WHEN s.login IS NULL THEN '[]'::jsonb ELSE coalesce((
    SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
    FROM aclexplode(coalesce(c.relacl,acldefault(CASE WHEN c.relkind='S' THEN 's'::"char" ELSE 'r'::"char" END,c.relowner))) acl
    WHERE acl.grantee=(SELECT oid FROM pg_roles WHERE rolname=s.login)
  ),'[]'::jsonb) END,
  'columns',coalesce((SELECT jsonb_agg(jsonb_build_array(a.attname,
    (SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable,acl.grantee=0) ORDER BY acl.privilege_type,acl.grantee)
     FROM aclexplode(a.attacl) acl WHERE acl.grantee=0 OR acl.grantee=(SELECT oid FROM pg_roles WHERE rolname=s.login))) ORDER BY a.attnum)
    FROM pg_attribute a WHERE a.attrelid=c.oid AND a.attnum>0 AND NOT a.attisdropped AND a.attacl IS NOT NULL),'[]'::jsonb)
 ) ORDER BY n.nspname,c.relname) AS value
 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace CROSS JOIN subject s
 WHERE n.nspname IN ('pg_catalog','information_schema') AND c.relkind IN ('r','p','v','m','f','S')
)
SELECT encode(sha256(convert_to(jsonb_build_object(
 'major',current_setting('server_version_num')::integer/10000,
 'functions',functions.value,'databases',databases.value,
 'schemas',schemas.value,'relations',relations.value)::text,'UTF8')),'hex') AS hash
FROM functions,databases,schemas,relations) postal_native,(SELECT encode(sha256(convert_to(coalesce(jsonb_agg(jsonb_build_object(
 'schema',n.nspname,'name',p.proname,'oid',p.oid::integer,'args',p.proargtypes::text,
 'returns',p.prorettype::integer,'owner',pg_get_userbyid(p.proowner),'definer',p.prosecdef,
 'config',p.proconfig,'body',encode(sha256(convert_to(p.prosrc,'UTF8')),'hex'),
 'execute',has_function_privilege('experiences_postal_owner',p.oid,'EXECUTE'),
 'direct',coalesce((SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl WHERE acl.grantee=(SELECT oid FROM pg_roles WHERE rolname='experiences_postal_owner')),'[]'::jsonb)
 ) ORDER BY n.nspname,p.oid),'[]'::jsonb)::text,'UTF8')),'hex') AS hash
 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
 WHERE n.nspname IN ('dojo','auth')) postal) pins
 WHERE native='793a79a611960fa551d8656758b301abc72585a663c1b19162a33fe9a4a6b319'
 AND native=lcs_native AND native=postal_native
 AND lcs='448859b6a7b2588ab01b413b0cb24d238ced3fc1251643b96895ce6b934acc6f'
 AND postal='b58c11e129747c0d1f2e7f20595aa1490c854821251e28ea0085b98b3253a5e1')
 THEN RAISE EXCEPTION 'Experiences native or definer dependency mismatch'; END IF;
END $dependencies$;
DO $audit$ BEGIN
 IF (SELECT count(*) FROM dojo.audit_log WHERE request_id='WU-1662:experiences:dev:136')<>(current_setting('neon.branch_id')='br-crimson-fog-ae22ws22')::int
 OR EXISTS(SELECT FROM dojo.audit_log WHERE request_id='WU-1662:experiences:dev:136' AND
 (actor_user_id IS DISTINCT FROM '3139edc3-2957-4804-aabc-814070eab5d2' OR action IS DISTINCT FROM 'experiences.credential.rebind.v1'
 OR feature_key IS DISTINCT FROM 'experiences.credential.rebind.v1' OR effect IS DISTINCT FROM 'success'
 OR meta IS DISTINCT FROM jsonb_build_object('credential_phase','private-pending','enabled',false)))
 THEN RAISE EXCEPTION 'Unexpected enrollment audit'; END IF;
END $audit$;
DO $receipt$ BEGIN
 IF (SELECT count(*) FROM dojo.audit_log WHERE request_id='WU-1662:dev:136:recovery')<>(current_setting('neon.branch_id')='br-crimson-fog-ae22ws22')::int
 OR EXISTS(SELECT FROM dojo.audit_log WHERE request_id='WU-1662:dev:136:recovery' AND
 (actor_user_id IS DISTINCT FROM '3139edc3-2957-4804-aabc-814070eab5d2' OR action IS DISTINCT FROM 'experiences.credential.replacement.v1'
 OR feature_key IS DISTINCT FROM 'experiences.credential.replacement.v1' OR effect IS DISTINCT FROM 'success'
 OR meta IS DISTINCT FROM jsonb_build_object('enabled',false,'baseline',136,'host','pending')))
 THEN RAISE EXCEPTION 'Unexpected replacement receipt'; END IF;
END $receipt$;
DO $stage$ BEGIN
 IF EXISTS(SELECT FROM dojo.schema_migration WHERE filename LIKE '137%') THEN RAISE EXCEPTION 'Slot occupied'; END IF;
 IF current_setting('neon.branch_id')='br-crimson-fog-ae22ws22' THEN
  UPDATE experiences_private.operation SET enabled=true,approval='73c92de2-d971-4938-8da8-4766e59868b7'::uuid,approved_at=clock_timestamp()
   WHERE operation='card.lcs.save.v1' AND NOT enabled;
  IF NOT FOUND THEN RAISE EXCEPTION 'LCS approval failed'; END IF;
  UPDATE experiences_private.enrollment SET enabled=true WHERE singleton AND NOT enabled;
  IF NOT FOUND OR NOT EXISTS(SELECT FROM experiences_private.enrollment e CROSS JOIN experiences_private.operation o
    WHERE e.singleton AND e.enabled AND o.enabled AND o.operation='card.lcs.save.v1' AND o.approval='73c92de2-d971-4938-8da8-4766e59868b7'::uuid)
  THEN RAISE EXCEPTION 'Expected both development controls on inside this transaction'; END IF;
  UPDATE experiences_private.enrollment SET enabled=false WHERE singleton AND enabled;
  IF NOT FOUND THEN RAISE EXCEPTION 'Group stop failed'; END IF;
 END IF;
END $stage$;
DO $profile$
BEGIN
 PERFORM pg_stat_clear_snapshot();
 IF EXISTS(SELECT FROM pg_stat_activity WHERE usename IN ('experiences_runtime_dev','experiences_runtime_prod'))
 THEN RAISE EXCEPTION 'Drain Experiences sessions'; END IF;
 IF (SELECT count(*) FROM experiences_private.enrollment)<>1
 OR NOT EXISTS(SELECT FROM experiences_private.enrollment e JOIN pg_roles r ON r.rolname=e.login
 WHERE e.singleton AND NOT e.enabled AND CASE WHEN current_setting('neon.branch_id')='br-crimson-fog-ae22ws22'
 THEN r.rolcanlogin AND e.issued_at IS NOT NULL AND e.issued_at<=clock_timestamp()
 AND e.expires_at=r.rolvaliduntil AND e.expires_at='2027-03-31 06:00:19.647403+00'::timestamptz
 AND e.expires_at>clock_timestamp() AND e.expires_at-e.issued_at<=interval '2160 hours'
 ELSE NOT r.rolcanlogin AND e.issued_at IS NULL AND e.expires_at IS NULL AND r.rolvaliduntil IS NULL END AND e.actor='3139edc3-2957-4804-aabc-814070eab5d2'
 AND ((e.branch_id='br-withered-snow-aea0yck6' AND e.login='experiences_runtime_prod' AND e.branch_id=current_setting('neon.branch_id'))
 OR (e.branch_id='br-crimson-fog-ae22ws22' AND e.login='experiences_runtime_dev' AND e.branch_id=current_setting('neon.branch_id')))
 AND NOT EXISTS(SELECT FROM pg_shdepend WHERE refclassid='pg_authid'::regclass AND refobjid=r.oid
 AND dbid<>(SELECT oid FROM pg_database WHERE datname=current_database())))
 THEN RAISE EXCEPTION 'Expected disabled binding and reviewed login state'; END IF;
 IF (SELECT array_agg(operation ORDER BY operation COLLATE "C") FROM experiences_private.operation)
 IS DISTINCT FROM ARRAY['card.lcs.save.v1','experience.postal.save.v1']
 OR NOT EXISTS(SELECT FROM experiences_private.operation WHERE operation='card.lcs.save.v1' AND
 CASE WHEN current_setting('neon.branch_id')='br-crimson-fog-ae22ws22' THEN enabled AND approval='73c92de2-d971-4938-8da8-4766e59868b7'::uuid
 AND approved_at BETWEEN (SELECT issued_at FROM experiences_private.enrollment) AND clock_timestamp()
 ELSE NOT enabled AND approval IS NULL AND approved_at IS NULL END)
 OR EXISTS(SELECT FROM experiences_private.operation WHERE operation='experience.postal.save.v1' AND (enabled OR approval IS NOT NULL OR approved_at IS NOT NULL))
 OR EXISTS(SELECT FROM xp_lcs_private.control WHERE enabled OR expires_at IS NOT NULL OR enrolled_at IS NOT NULL)
 THEN RAISE EXCEPTION 'Unexpected operation or standalone approval'; END IF;
 IF EXISTS(SELECT FROM experiences_private.audit) OR EXISTS(SELECT FROM dojo.xp_lcs_receipt)
 OR EXISTS(SELECT FROM dojo.xp_postal_receipt)
 OR EXISTS(SELECT FROM dojo.audit_log WHERE action='experiences.credential.bootstrap.v1')
 THEN RAISE EXCEPTION 'Preserve existing evidence and reconcile separately'; END IF;
 IF (WITH roles AS (
 SELECT (SELECT login::regrole FROM experiences_private.enrollment) client,
 'experiences_lcs_owner'::regrole lcs,'experiences_postal_owner'::regrole postal
), expected(signature,owner_id,lf,crlf) AS (VALUES
('experiences_private.drain_v1()','tullyelly_admin'::regrole,'24157b79dc7a918f4e4ae9f4490c9ac901d2f006f1b9a0901ee6baebbe2ded02','c58b5250f0923fbf32a4458e65dc3b09ae1ebef4022c236ed483c9f640d271c5'),
('experiences_private.guard_v1(text,boolean)','tullyelly_admin'::regrole,'f3da69e80f940945bfcec2b5d7c1c11bd4dd6fe4b930175dcd1912ccf72d120a','53ddb32996c718f30f930567961d52e854dcac5564e6bb376e05afdfdb53dc62'),
('experiences_api.lcs_ready_v1()','experiences_lcs_owner'::regrole,'a1d1642f92f15bf1fe8d62962a57dc3825c20225f32a0edd14bffe80084e1060','d5728ca7b2b0203b2ff75305fd9bcf1acbc29349bc8bbdb62cfa6c2378216203'),
('experiences_api.lcs_commit_v1(uuid,text)','experiences_lcs_owner'::regrole,'774c70e412f911e9e5d92a8d889f9df611f8519320ed1df4aaad0b54fb6948e5','aea33bba9e015a24465a2d304135d044485a8c674420a198ca782e18d9fc4346'),
('experiences_api.lcs_save_v1(uuid,jsonb,text)','experiences_lcs_owner'::regrole,'a10876a1ef3ff17f94908355c6b6cd81927ec24f44c5cc680bc3842b92933d20','5ce3d5e1046654ca2d3b73bb483b6bce3bdedb696bacc9c1031213c82ae731df'),
('experiences_api.lcs_read_v1(uuid,jsonb)','experiences_lcs_owner'::regrole,'c3c293dacdeb6b35c45c285eaf58d54b9333609cdb468f1deb2352064bcf140e','e759bc86159b59e1b3ca1d5791eaa971d9005366653ea8b160540ae41efac4ec'),
('experiences_api.postal_ready_v1()','experiences_postal_owner'::regrole,'dba141736bc64efad8be739c4856d4fa703740493a46c6815bfd84b72e05cb27','a3f92fd7e8021a199972d7d820e1d8c5702096fb9885c0ce36585f883c01a758'),
('experiences_api.postal_commit_v1(uuid,text)','experiences_postal_owner'::regrole,'59813d14c2e38dd4dfd13d8af153ca44875634cc2c9cce81f199b658bd494fd3','d1413e511dda53575be99d7fc43892c29056f8b80039f983bf610f2d12898b09'),
('experiences_api.postal_save_v1(uuid,jsonb,text)','experiences_postal_owner'::regrole,'2283a1136b71b1cb57ad1a09cce2aefbffc489590ee4139580ce68f553d65a67','964a8f355582d15012a1bf6f2f20d651771c10c8eae649f971c43fe6c0709570'),
('experiences_api.postal_read_v1(uuid,jsonb)','experiences_postal_owner'::regrole,'a80bc03b2f05ba10cbad48a57e11d7f6f377656c500fd1304c439e1be065c2ac','3e7539cd6037d75d0592de8b30b6c22b6b9efc09d044589b0bbc4ca7564352f1'),
('dojo.xp_lcs_save_v1(uuid,jsonb,text)','tullyelly_admin'::regrole,'2c12824c57f6c048398f8bd67f8d12b3bdc2928a6935f2849c6c019423ddbd75','f80caccc44a5b94ec42256c756b185ae23652af81141ce1628933ab7fa225c9a'),
('dojo.xp_postal_save_v1(uuid,jsonb,text)','tullyelly_admin'::regrole,'5aea9a4a87fa03c63a7a99427f1aa58d61f813c18b59b338d15f0a00d0102188','d16da2829a12b1b30b5217086f5dd728566a66860184e143c0838a6e884c581e')
), actual AS (
 SELECT p.*,n.nspname,n.nspname||'.'||p.proname||'('||replace(oidvectortypes(p.proargtypes),' ','')||')' signature
 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
 WHERE n.nspname IN ('experiences_private','experiences_api') OR
 (n.nspname='dojo' AND p.proname IN ('xp_lcs_save_v1','xp_postal_save_v1'))
), rights AS (
 SELECT n.nspname||'.'||c.relname AS object_name, ''::text col,a.* FROM pg_class c
 JOIN pg_namespace n ON n.oid=c.relnamespace CROSS JOIN LATERAL aclexplode(c.relacl) a
 UNION ALL
 SELECT n.nspname||'.'||c.relname,t.attname::text,a.* FROM pg_attribute t JOIN pg_class c ON c.oid=t.attrelid
 JOIN pg_namespace n ON n.oid=c.relnamespace CROSS JOIN LATERAL aclexplode(t.attacl) a WHERE t.attacl IS NOT NULL
), grants AS (
 SELECT grantee::regrole::text||':'||object_name||':'||col||':'||privilege_type privilege,grantor,is_grantable
 FROM rights,roles WHERE grantee IN(client,lcs,postal) OR (object_name LIKE 'experiences#_private.%' ESCAPE '#' AND grantee<>'tullyelly_admin'::regrole)
)
SELECT current_database()='tullyelly_db' AND current_setting('neon.branch_id') IN ('br-crimson-fog-ae22ws22','br-withered-snow-aea0yck6')
 AND (SELECT count(*) FROM pg_roles WHERE left(rolname,12)='experiences_')=3
 AND NOT EXISTS(SELECT FROM pg_roles WHERE oid IN(client,lcs,postal) AND
 (rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolinherit OR rolbypassrls OR rolconfig IS NOT NULL
 OR (oid<>client AND rolcanlogin) OR (oid=client AND (rolconnlimit<>2 OR rolcanlogin<>(rolname='experiences_runtime_dev')
 OR (rolcanlogin AND (rolvaliduntil IS NULL OR NOT isfinite(rolvaliduntil) OR rolvaliduntil<=clock_timestamp() OR rolvaliduntil>clock_timestamp()+interval '2160 hours'))))))
 AND NOT EXISTS(SELECT FROM pg_db_role_setting WHERE setrole IN(client,lcs,postal))
 AND NOT EXISTS(SELECT FROM pg_auth_members WHERE member IN(client,lcs,postal) OR (roleid IN(client,lcs,postal)
 AND (member<>'tullyelly_admin'::regrole OR NOT admin_option OR set_option OR inherit_option OR grantor<>'cloud_admin'::regrole)))
 AND NOT EXISTS(SELECT FROM pg_namespace n WHERE n.nspname !~ '^pg_(toast|temp)' AND n.nspname NOT IN ('pg_catalog','information_schema')
 AND (has_schema_privilege(client,n.oid,'CREATE') OR has_schema_privilege(lcs,n.oid,'CREATE') OR has_schema_privilege(postal,n.oid,'CREATE')
 OR (n.nspname NOT IN ('public','experiences_api') AND has_schema_privilege(client,n.oid,'USAGE'))
 OR (n.nspname NOT IN ('public','dojo','experiences_api','experiences_private') AND
 (has_schema_privilege(lcs,n.oid,'USAGE') OR has_schema_privilege(postal,n.oid,'USAGE')))))
 AND has_schema_privilege(client,'experiences_api','USAGE')
 AND NOT EXISTS(SELECT FROM pg_namespace n CROSS JOIN LATERAL aclexplode(n.nspacl) a
 WHERE nspname IN ('experiences_api','experiences_private') AND a.grantee<>nspowner AND
 (a.is_grantable OR a.privilege_type<>'USAGE' OR (a.grantee NOT IN (lcs,postal) AND (a.grantee<>client OR nspname<>'experiences_api'))))
 AND NOT EXISTS(SELECT FROM pg_shdepend WHERE refclassid='pg_authid'::regclass AND refobjid=client
 AND dbid IN (0,(SELECT oid FROM pg_database WHERE datname=current_database()))
 AND NOT (deptype='a' AND objsubid=0 AND ((classid='pg_namespace'::regclass AND objid='experiences_api'::regnamespace)
 OR (classid='pg_proc'::regclass AND objid IN (SELECT oid FROM actual WHERE nspname='experiences_api')))))
 AND NOT EXISTS(SELECT FROM pg_class c JOIN pg_namespace n ON c.relnamespace=n.oid WHERE
 ((nspname='dojo' AND left(c.relname,3)='xp_') OR nspname='experiences_private') AND
 (c.relowner<>'tullyelly_admin'::regrole OR c.relrowsecurity OR EXISTS(SELECT FROM pg_trigger WHERE tgrelid=c.oid AND NOT tgisinternal
 AND NOT (nspname='experiences_private' AND tgname IN ('drain_operation','drain_group') AND tgenabled='O'
 AND tgfoid=(SELECT oid FROM actual WHERE proname='drain_v1')))))
 AND (SELECT count(*) FROM pg_trigger WHERE tgfoid=(SELECT oid FROM actual WHERE proname='drain_v1') AND tgenabled='O')=2
 AND (SELECT array_agg(privilege ORDER BY privilege COLLATE "C")=ARRAY[
'experiences_lcs_owner:dojo.xp_answer::INSERT',
'experiences_lcs_owner:dojo.xp_answer:code:SELECT',
'experiences_lcs_owner:dojo.xp_answer:opinion:SELECT',
'experiences_lcs_owner:dojo.xp_answer:revision:SELECT',
'experiences_lcs_owner:dojo.xp_answer:value:SELECT',
'experiences_lcs_owner:dojo.xp_event:actor:INSERT',
'experiences_lcs_owner:dojo.xp_event:id:SELECT',
'experiences_lcs_owner:dojo.xp_event:kind:INSERT',
'experiences_lcs_owner:dojo.xp_event:occurred_on:INSERT',
'experiences_lcs_owner:dojo.xp_event:occurred_on:SELECT',
'experiences_lcs_owner:dojo.xp_event:stop:INSERT',
'experiences_lcs_owner:dojo.xp_event:stop:SELECT',
'experiences_lcs_owner:dojo.xp_event:subject:INSERT',
'experiences_lcs_owner:dojo.xp_event:subject:SELECT',
'experiences_lcs_owner:dojo.xp_event:withdrawn_at:SELECT',
'experiences_lcs_owner:dojo.xp_lcs_receipt::SELECT',
'experiences_lcs_owner:dojo.xp_lcs_receipt:digest:INSERT',
'experiences_lcs_owner:dojo.xp_lcs_receipt:request_id:INSERT',
'experiences_lcs_owner:dojo.xp_lcs_receipt:response:INSERT',
'experiences_lcs_owner:dojo.xp_lot:id:SELECT',
'experiences_lcs_owner:dojo.xp_lot:lot_key:INSERT',
'experiences_lcs_owner:dojo.xp_lot:lot_key:SELECT',
'experiences_lcs_owner:dojo.xp_lot:quantity:INSERT',
'experiences_lcs_owner:dojo.xp_lot:quantity:SELECT',
'experiences_lcs_owner:dojo.xp_lot:visit:INSERT',
'experiences_lcs_owner:dojo.xp_lot:visit:SELECT',
'experiences_lcs_owner:dojo.xp_opinion:event:INSERT',
'experiences_lcs_owner:dojo.xp_opinion:event:SELECT',
'experiences_lcs_owner:dojo.xp_opinion:id:SELECT',
'experiences_lcs_owner:dojo.xp_opinion:kind:INSERT',
'experiences_lcs_owner:dojo.xp_opinion:reviewer:INSERT',
'experiences_lcs_owner:dojo.xp_opinion:reviewer:SELECT',
'experiences_lcs_owner:dojo.xp_opinion:subject:INSERT',
'experiences_lcs_owner:dojo.xp_reviewer:id:SELECT',
'experiences_lcs_owner:dojo.xp_reviewer:identity_kind:SELECT',
'experiences_lcs_owner:dojo.xp_revision:actor:INSERT',
'experiences_lcs_owner:dojo.xp_revision:answer_code:INSERT',
'experiences_lcs_owner:dojo.xp_revision:answer_version:INSERT',
'experiences_lcs_owner:dojo.xp_revision:effective_on:INSERT',
'experiences_lcs_owner:dojo.xp_revision:effective_on:SELECT',
'experiences_lcs_owner:dojo.xp_revision:kind:INSERT',
'experiences_lcs_owner:dojo.xp_revision:opinion:INSERT',
'experiences_lcs_owner:dojo.xp_revision:opinion:SELECT',
'experiences_lcs_owner:dojo.xp_revision:revision:INSERT',
'experiences_lcs_owner:dojo.xp_revision:revision:SELECT',
'experiences_lcs_owner:dojo.xp_revision:score:INSERT',
'experiences_lcs_owner:dojo.xp_revision:score:SELECT',
'experiences_lcs_owner:dojo.xp_shop_report::INSERT',
'experiences_lcs_owner:dojo.xp_shop_report::SELECT',
'experiences_lcs_owner:dojo.xp_subject:id:SELECT',
'experiences_lcs_owner:dojo.xp_subject:id:UPDATE',
'experiences_lcs_owner:dojo.xp_subject:kind:SELECT',
'experiences_lcs_owner:dojo.xp_subject:retired_at:SELECT',
'experiences_lcs_owner:dojo.xp_visit:day:INSERT',
'experiences_lcs_owner:dojo.xp_visit:day:SELECT',
'experiences_lcs_owner:dojo.xp_visit:event:INSERT',
'experiences_lcs_owner:dojo.xp_visit:event:SELECT',
'experiences_lcs_owner:dojo.xp_visit:subject:INSERT',
'experiences_lcs_owner:dojo.xp_visit:subject:SELECT',
'experiences_lcs_owner:experiences_private.audit::SELECT',
'experiences_lcs_owner:experiences_private.audit:approval:INSERT',
'experiences_lcs_owner:experiences_private.audit:event:INSERT',
'experiences_lcs_owner:experiences_private.audit:fingerprint:INSERT',
'experiences_lcs_owner:experiences_private.audit:operation:INSERT',
'experiences_lcs_owner:experiences_private.audit:request_id:INSERT',
'experiences_lcs_owner:experiences_private.enrollment::SELECT',
'experiences_lcs_owner:experiences_private.enrollment:singleton:UPDATE',
'experiences_lcs_owner:experiences_private.operation::SELECT',
'experiences_lcs_owner:experiences_private.operation:operation:UPDATE',
'experiences_postal_owner:dojo.tcdb_trade:id:SELECT',
'experiences_postal_owner:dojo.tcdb_trade:id:UPDATE',
'experiences_postal_owner:dojo.tcdb_trade:trade_id:SELECT',
'experiences_postal_owner:dojo.xp_answer::INSERT',
'experiences_postal_owner:dojo.xp_answer:code:SELECT',
'experiences_postal_owner:dojo.xp_answer:opinion:SELECT',
'experiences_postal_owner:dojo.xp_answer:revision:SELECT',
'experiences_postal_owner:dojo.xp_answer:value:SELECT',
'experiences_postal_owner:dojo.xp_event:actor:INSERT',
'experiences_postal_owner:dojo.xp_event:id:SELECT',
'experiences_postal_owner:dojo.xp_event:kind:INSERT',
'experiences_postal_owner:dojo.xp_event:occurred_on:INSERT',
'experiences_postal_owner:dojo.xp_event:occurred_on:SELECT',
'experiences_postal_owner:dojo.xp_event:stop:INSERT',
'experiences_postal_owner:dojo.xp_event:stop:SELECT',
'experiences_postal_owner:dojo.xp_event:subject:INSERT',
'experiences_postal_owner:dojo.xp_event:subject:SELECT',
'experiences_postal_owner:dojo.xp_event:withdrawn_at:SELECT',
'experiences_postal_owner:dojo.xp_office:state:SELECT',
'experiences_postal_owner:dojo.xp_office:subject:SELECT',
'experiences_postal_owner:dojo.xp_office:subject:UPDATE',
'experiences_postal_owner:dojo.xp_opinion:event:INSERT',
'experiences_postal_owner:dojo.xp_opinion:event:SELECT',
'experiences_postal_owner:dojo.xp_opinion:id:SELECT',
'experiences_postal_owner:dojo.xp_opinion:kind:INSERT',
'experiences_postal_owner:dojo.xp_opinion:reviewer:INSERT',
'experiences_postal_owner:dojo.xp_opinion:reviewer:SELECT',
'experiences_postal_owner:dojo.xp_opinion:subject:INSERT',
'experiences_postal_owner:dojo.xp_postal:day:INSERT',
'experiences_postal_owner:dojo.xp_postal:day:SELECT',
'experiences_postal_owner:dojo.xp_postal:event:INSERT',
'experiences_postal_owner:dojo.xp_postal:event:SELECT',
'experiences_postal_owner:dojo.xp_postal:subject:INSERT',
'experiences_postal_owner:dojo.xp_postal:subject:SELECT',
'experiences_postal_owner:dojo.xp_postal_receipt::SELECT',
'experiences_postal_owner:dojo.xp_postal_receipt:digest:INSERT',
'experiences_postal_owner:dojo.xp_postal_receipt:request_id:INSERT',
'experiences_postal_owner:dojo.xp_postal_receipt:response:INSERT',
'experiences_postal_owner:dojo.xp_postal_trade:trade:INSERT',
'experiences_postal_owner:dojo.xp_postal_trade:trade:SELECT',
'experiences_postal_owner:dojo.xp_postal_trade:visit:INSERT',
'experiences_postal_owner:dojo.xp_postal_trade:visit:SELECT',
'experiences_postal_owner:dojo.xp_reviewer:id:SELECT',
'experiences_postal_owner:dojo.xp_reviewer:identity_kind:SELECT',
'experiences_postal_owner:dojo.xp_revision:actor:INSERT',
'experiences_postal_owner:dojo.xp_revision:answer_code:INSERT',
'experiences_postal_owner:dojo.xp_revision:answer_version:INSERT',
'experiences_postal_owner:dojo.xp_revision:effective_on:INSERT',
'experiences_postal_owner:dojo.xp_revision:effective_on:SELECT',
'experiences_postal_owner:dojo.xp_revision:kind:INSERT',
'experiences_postal_owner:dojo.xp_revision:opinion:INSERT',
'experiences_postal_owner:dojo.xp_revision:opinion:SELECT',
'experiences_postal_owner:dojo.xp_revision:revision:INSERT',
'experiences_postal_owner:dojo.xp_revision:revision:SELECT',
'experiences_postal_owner:dojo.xp_revision:score:INSERT',
'experiences_postal_owner:dojo.xp_revision:score:SELECT',
'experiences_postal_owner:dojo.xp_revision:verdict:INSERT',
'experiences_postal_owner:dojo.xp_revision:verdict:SELECT',
'experiences_postal_owner:dojo.xp_subject:canonical:SELECT',
'experiences_postal_owner:dojo.xp_subject:id:SELECT',
'experiences_postal_owner:dojo.xp_subject:id:UPDATE',
'experiences_postal_owner:dojo.xp_subject:kind:SELECT',
'experiences_postal_owner:dojo.xp_subject:retired_at:SELECT',
'experiences_postal_owner:dojo.xp_trade:subject:SELECT',
'experiences_postal_owner:dojo.xp_trade:subject:UPDATE',
'experiences_postal_owner:dojo.xp_trade:trade_pk:SELECT',
'experiences_postal_owner:experiences_private.audit::SELECT',
'experiences_postal_owner:experiences_private.audit:approval:INSERT',
'experiences_postal_owner:experiences_private.audit:event:INSERT',
'experiences_postal_owner:experiences_private.audit:fingerprint:INSERT',
'experiences_postal_owner:experiences_private.audit:operation:INSERT',
'experiences_postal_owner:experiences_private.audit:request_id:INSERT',
'experiences_postal_owner:experiences_private.enrollment::SELECT',
'experiences_postal_owner:experiences_private.enrollment:singleton:UPDATE',
'experiences_postal_owner:experiences_private.operation::SELECT',
'experiences_postal_owner:experiences_private.operation:operation:UPDATE'
 ] AND bool_and(grantor='tullyelly_admin'::regrole AND NOT is_grantable) FROM grants)
 AND (SELECT count(*)=12 AND count(a.oid)=12 AND count(e.signature)=12 AND bool_and(
 a.proowner=e.owner_id AND a.prosecdef=(a.nspname='experiences_api')
 AND a.prolang=(SELECT oid FROM pg_language WHERE lanname='plpgsql')
 AND a.proconfig IS NOT DISTINCT FROM ARRAY['search_path=pg_catalog, pg_temp']
 AND a.prokind='f' AND a.provolatile='v' AND a.proparallel='u' AND NOT a.proleakproof
 AND encode(sha256(convert_to(a.prosrc,'UTF8')),'hex') IN (e.lf,e.crlf)
 AND a.proacl IS NOT NULL AND has_function_privilege(client,a.oid,'EXECUTE')=(a.nspname='experiences_api')
 AND NOT EXISTS(SELECT FROM aclexplode(a.proacl) x WHERE x.grantee<>a.proowner AND (x.is_grantable OR
 CASE a.nspname WHEN 'experiences_api' THEN x.grantee<>client
 WHEN 'experiences_private' THEN a.proname<>'guard_v1' OR x.grantee NOT IN(lcs,postal)
 ELSE CASE a.proname WHEN 'xp_lcs_save_v1' THEN x.grantee NOT IN(lcs,'xp_lcs_owner'::regrole)
 ELSE x.grantee<>postal END END)))
 FROM expected e FULL JOIN actual a USING(signature)) AS verified FROM roles) IS DISTINCT FROM true THEN RAISE EXCEPTION 'Unexpected catalog, grants, memberships or function bodies'; END IF;
END $profile$;

DO $check$
BEGIN
 IF (SELECT encode(sha256(convert_to(coalesce(jsonb_agg(jsonb_build_object(
 'schema',n.nspname,'name',p.proname,'oid',p.oid::integer,'args',p.proargtypes::text,
 'returns',p.prorettype::integer,'owner',pg_get_userbyid(p.proowner),'definer',p.prosecdef,
 'config',p.proconfig,'body',encode(sha256(convert_to(p.prosrc,'UTF8')),'hex'),
 'execute',has_function_privilege('bricks_routine_owner',p.oid,'EXECUTE'),
 'direct',coalesce((SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl WHERE acl.grantee=(SELECT oid FROM pg_roles WHERE rolname='bricks_routine_owner')),'[]'::jsonb)
 ) ORDER BY n.nspname,p.oid),'[]'::jsonb)::text,'UTF8')),'hex') AS hash
 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
 WHERE n.nspname IN ('dojo','auth')) IS DISTINCT FROM (CASE current_setting('neon.branch_id',true)
 WHEN 'br-crimson-fog-ae22ws22' THEN '6b9f29db5b52cf4889604ae5b0843314316928f65f3a3549ea65fe6460db1f30'
 WHEN 'br-withered-snow-aea0yck6' THEN '6b9f29db5b52cf4889604ae5b0843314316928f65f3a3549ea65fe6460db1f30' END) THEN
 RAISE EXCEPTION '126 bricks dependency mismatch'; END IF;
 IF NOT EXISTS(SELECT FROM pg_auth_members WHERE member=current_user::regrole AND roleid='bricks_routine_owner'::regrole AND admin_option AND NOT inherit_option AND NOT set_option)
 OR EXISTS(SELECT FROM pg_auth_members WHERE member=current_user::regrole AND roleid='bricks_routine_owner'::regrole AND (grantor=current_user::regrole OR inherit_option OR set_option))
 OR NOT has_schema_privilege(current_user,'automation_private','CREATE')
 OR NOT EXISTS(SELECT FROM pg_proc WHERE oid='automation_private.issues_v1(name)'::regprocedure AND
 (SELECT array_agg(a.grantee::regrole::text ORDER BY a.grantee::regrole::text COLLATE "C") FROM aclexplode(proacl) a
 WHERE NOT a.is_grantable AND a.grantor=proowner) = ARRAY['bricks_routine_owner','neondb_owner','tullyelly_admin'] AND cardinality(proacl)=3)
 THEN RAISE EXCEPTION '126 bricks operator or guard ACL mismatch'; END IF;
END $check$;
DO $check$
BEGIN
 IF (SELECT encode(sha256(convert_to(coalesce(jsonb_agg(jsonb_build_object(
 'schema',n.nspname,'name',p.proname,'oid',p.oid::integer,'args',p.proargtypes::text,
 'returns',p.prorettype::integer,'owner',pg_get_userbyid(p.proowner),'definer',p.prosecdef,
 'config',p.proconfig,'body',encode(sha256(convert_to(p.prosrc,'UTF8')),'hex'),
 'execute',has_function_privilege('cardattack_routine_owner',p.oid,'EXECUTE'),
 'direct',coalesce((SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl WHERE acl.grantee=(SELECT oid FROM pg_roles WHERE rolname='cardattack_routine_owner')),'[]'::jsonb)
 ) ORDER BY n.nspname,p.oid),'[]'::jsonb)::text,'UTF8')),'hex') AS hash
 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
 WHERE n.nspname IN ('dojo','auth')) IS DISTINCT FROM (CASE current_setting('neon.branch_id',true)
 WHEN 'br-crimson-fog-ae22ws22' THEN '6b9f29db5b52cf4889604ae5b0843314316928f65f3a3549ea65fe6460db1f30'
 WHEN 'br-withered-snow-aea0yck6' THEN '6b9f29db5b52cf4889604ae5b0843314316928f65f3a3549ea65fe6460db1f30' END) THEN
 RAISE EXCEPTION '126 cardattack dependency mismatch'; END IF;
 IF NOT EXISTS(SELECT FROM pg_auth_members WHERE member=current_user::regrole AND roleid='cardattack_routine_owner'::regrole AND admin_option AND NOT inherit_option AND NOT set_option)
 OR EXISTS(SELECT FROM pg_auth_members WHERE member=current_user::regrole AND roleid='cardattack_routine_owner'::regrole AND (grantor=current_user::regrole OR inherit_option OR set_option))
 OR NOT has_schema_privilege(current_user,'cardattack_private','CREATE')
 OR NOT EXISTS(SELECT FROM pg_proc WHERE oid='cardattack_private.issues_v1(name)'::regprocedure AND
 (SELECT array_agg(a.grantee::regrole::text ORDER BY a.grantee::regrole::text COLLATE "C") FROM aclexplode(proacl) a
 WHERE NOT a.is_grantable AND a.grantor=proowner) = ARRAY['cardattack_routine_owner','neondb_owner','tullyelly_admin'] AND cardinality(proacl)=3)
 THEN RAISE EXCEPTION '126 cardattack operator or guard ACL mismatch'; END IF;
END $check$;
DO $routines$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='automation_private' AND proc.proname='issues_v1' AND proc.proargtypes::text='19' AND proc.prorettype=1009 AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('17e5568ddf083a4b6a9aa2f865f30d21552af0d2b804cf2a3a5e9f874a507bd9','cd643027c836b0cf7c6f81d86caeb990f3a2c2dfd680557f33ec9a556b5aa7f2') AND pg_get_userbyid(proc.proowner)='bricks_routine_owner' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: automation_private.issues_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='automation_private' AND proc.proname='authorize_v1' AND proc.proargtypes::text='16' AND proc.prorettype=2950 AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('c007a986dbb24718239122214804051d27e626ec0a1774369d392c823c4fee80','d7cb998416488036c0e2d705419c77ff7637ca20080068e9958a15c84f28658e') AND pg_get_userbyid(proc.proowner)='bricks_routine_owner' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: automation_private.authorize_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='automation_api' AND proc.proname='health_v1' AND proc.proargtypes::text='' AND proc.prorettype=3802 AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('4eb4d48db7ac0f61c3dcaa894a52d2d2be060021501a14052296740741ba1e71','d47c216157e0cf651e608ceda01cebeaf0f0a6c33ac46cf2af6e49a54e17ef22') AND pg_get_userbyid(proc.proowner)='bricks_routine_owner' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: automation_api.health_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='automation_api' AND proc.proname='commit_check_v1' AND proc.proargtypes::text='' AND proc.prorettype=3802 AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('6511e0431998373cf9a16291ea84d771b48966a7771e08303128d94ea875dead','97455342364d4a69201651a30091c44b52228df54c44d2ac3b16a536a0585a58') AND pg_get_userbyid(proc.proowner)='bricks_routine_owner' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: automation_api.commit_check_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='automation_api' AND proc.proname='bricks_read_v1' AND proc.proargtypes::text='25 1082 2950' AND proc.prorettype=3802 AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('a4f6bac9b83878eb502ccb799ee9d85edea9de0eb7ea9a36d6bdc8cdb658a13a','cd63c5aa1f306b8b0cac78b27aff38d3d02320a0de8cac4b253712cdd34aeffa') AND pg_get_userbyid(proc.proowner)='bricks_routine_owner' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: automation_api.bricks_read_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='automation_api' AND proc.proname='bricks_save_v1' AND proc.proargtypes::text='2950 3802' AND proc.prorettype=3802 AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('ee8571a8ad6ca8930889300a71c1bacb6154817a34b7cd8d38e766a5821c173b','32cd4bcd01cbee16fb7aee10a84a1221bc0897b67511fe2b287cc3b26202706a') AND pg_get_userbyid(proc.proowner)='bricks_routine_owner' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: automation_api.bricks_save_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='automation_api' AND proc.proname='development_verify_v1' AND proc.proargtypes::text='' AND proc.prorettype=3802 AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('5b1e78246a8bbfca4c73dc3a038f60918eb58e4fcb5d57482ce3ab4fb868f192','a33df06b927219c5e0bc850163435c499ef9db1eff284ed25cbfed66e5c62e72') AND pg_get_userbyid(proc.proowner)='bricks_routine_owner' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: automation_api.development_verify_v1'; END IF;
 IF (SELECT count(*) FROM pg_proc proc JOIN pg_namespace namespace ON namespace.oid=proc.pronamespace WHERE namespace.nspname IN ('automation_api','automation_private'))<>7 OR EXISTS(SELECT 1 FROM pg_proc proc JOIN pg_namespace namespace ON namespace.oid=proc.pronamespace CROSS JOIN LATERAL aclexplode(coalesce(proc.proacl,acldefault('f',proc.proowner))) acl WHERE namespace.nspname IN ('automation_api','automation_private') AND acl.grantee=0) THEN RAISE EXCEPTION 'routine surface drift'; END IF;
END $routines$;
DO $routines$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='cardattack_private' AND proc.proname='issues_v1' AND proc.proargtypes::text='19' AND proc.prorettype=1009 AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('6af80b8d634963a1d7002f464033b20dbe017dfb61d0da77014fb2ead4d81ea0','e9839efaf87b5cb18bf0a652f52809b8533e708ea5b79eeb3797b698f947ae7f') AND pg_get_userbyid(proc.proowner)='cardattack_routine_owner' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: cardattack_private.issues_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='cardattack_private' AND proc.proname='valid_claim_v1' AND proc.proargtypes::text='3802' AND proc.prorettype=16 AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('a13e427934ef0c77f1f4c946f77e795f79a651a580074e77436be2b6084db26f','bbf50384982ebfccbc596bebc88c661d64ccbcd38e84fdf2c9586ad97e90639b') AND pg_get_userbyid(proc.proowner)='cardattack_routine_owner' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: cardattack_private.valid_claim_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='cardattack_private' AND proc.proname='authorize_v1' AND proc.proargtypes::text='16' AND proc.prorettype=2950 AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('3feff3b944f851a483fe40cce2a79440612ceba8989566242d9c1b68b2af0ee6','ef66af51315d61db36f6419156afd2e7dc6525839db94a447cdf080f45679886') AND pg_get_userbyid(proc.proowner)='cardattack_routine_owner' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: cardattack_private.authorize_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='cardattack_api' AND proc.proname='health_v1' AND proc.proargtypes::text='' AND proc.prorettype=3802 AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('8208969b6a780f2b3ecafdf24176dcef00682d1ee367576a814b6b59d6a40914','7ec38400fecc35aa74bf9c1a9fae842e7cca56d58a01a0b211d69facc8af8635') AND pg_get_userbyid(proc.proowner)='cardattack_routine_owner' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: cardattack_api.health_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='cardattack_api' AND proc.proname='commit_check_v1' AND proc.proargtypes::text='' AND proc.prorettype=3802 AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('c85b5ead0d9e41efaa25e22c44fb20d47e8a43be1fd01745f5c3ab945f8dbfb9','6c57cd7f32c4187d708ca58b30fefdbf3135dfea9a13620e90fdd316cc1c68dd') AND pg_get_userbyid(proc.proowner)='cardattack_routine_owner' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: cardattack_api.commit_check_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='cardattack_api' AND proc.proname='memberships_read_v1' AND proc.proargtypes::text='2950' AND proc.prorettype=3802 AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('9a369608f6cad331fcff85ba0603e8217d372b2ce17c7f53afa668560119d682','df47ffaab917b4551c9f3516adcb9703a8338caecc5babcf0296d42534177465') AND pg_get_userbyid(proc.proowner)='cardattack_routine_owner' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: cardattack_api.memberships_read_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='cardattack_api' AND proc.proname='memberships_add_v1' AND proc.proargtypes::text='2950 3802' AND proc.prorettype=3802 AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('cb36b9ab1a846511c1ea514ce86643548c93288fc88390e868c10808265be138','a621a429599495bfddc549de84e2869bc8b314794d4d8d66ab4b9139f114491d') AND pg_get_userbyid(proc.proowner)='cardattack_routine_owner' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: cardattack_api.memberships_add_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='cardattack_api' AND proc.proname='development_verify_v1' AND proc.proargtypes::text='' AND proc.prorettype=3802 AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('6e5ca28684d9e39bfc7ac8f6cb1a3cf333abc9ed539b2b49de7b1201ce16c0bc','74dad735b1ab30c70bf6d326e3ca07e0448c80f1461f6bb71dd91944671bdad8') AND pg_get_userbyid(proc.proowner)='cardattack_routine_owner' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: cardattack_api.development_verify_v1'; END IF;
 IF (SELECT count(*) FROM pg_proc proc JOIN pg_namespace namespace ON namespace.oid=proc.pronamespace WHERE namespace.nspname IN ('cardattack_api','cardattack_private'))<>8 OR EXISTS(SELECT 1 FROM pg_proc proc JOIN pg_namespace namespace ON namespace.oid=proc.pronamespace CROSS JOIN LATERAL aclexplode(coalesce(proc.proacl,acldefault('f',proc.proowner))) acl WHERE namespace.nspname IN ('cardattack_api','cardattack_private') AND acl.grantee=0) THEN RAISE EXCEPTION 'routine surface drift'; END IF;
END $routines$;
DO $dependencies$ BEGIN
 IF NOT EXISTS(SELECT FROM (SELECT current_setting('neon.branch_id') branch, (
WITH subject AS (SELECT (select login from experiences_private.enrollment)::name AS login),
functions AS (
 SELECT jsonb_agg(jsonb_build_object(
  'schema',n.nspname,'name',p.proname,'oid',p.oid::integer,
  'args',p.proargtypes::text,'returns',p.prorettype::integer,
  'owner',pg_get_userbyid(p.proowner),'definer',p.prosecdef,
  'volatile',p.provolatile,'config',p.proconfig,
  'body',encode(sha256(convert_to(p.prosrc,'UTF8')),'hex'),
  'execute',CASE WHEN s.login IS NULL THEN EXISTS(
    SELECT 1 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl
    WHERE acl.grantee=0 AND acl.privilege_type='EXECUTE')
    ELSE has_function_privilege(s.login,p.oid,'EXECUTE') END,
  'grant',CASE WHEN s.login IS NULL THEN EXISTS(
    SELECT 1 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl
    WHERE acl.grantee=0 AND acl.privilege_type='EXECUTE' AND acl.is_grantable)
    ELSE has_function_privilege(s.login,p.oid,'EXECUTE WITH GRANT OPTION') END,
  'direct',CASE WHEN s.login IS NULL THEN '[]'::jsonb ELSE coalesce((
    SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
    FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl
    WHERE acl.grantee=(SELECT oid FROM pg_roles WHERE rolname=s.login)), '[]'::jsonb) END
 ) ORDER BY n.nspname,p.oid) AS value
 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace CROSS JOIN subject s
 WHERE n.nspname IN ('pg_catalog','information_schema')
),
databases AS (
 SELECT jsonb_agg(jsonb_build_object('name',d.datname,'owner',pg_get_userbyid(d.datdba),
  'permissions',(SELECT jsonb_agg(jsonb_build_array(privilege,
    CASE WHEN s.login IS NULL THEN EXISTS(
      SELECT 1 FROM aclexplode(coalesce(d.datacl,acldefault('d',d.datdba))) acl
      WHERE acl.grantee=0 AND acl.privilege_type=privilege)
    ELSE has_database_privilege(s.login,d.oid,privilege) END,
    CASE WHEN s.login IS NULL THEN EXISTS(
      SELECT 1 FROM aclexplode(coalesce(d.datacl,acldefault('d',d.datdba))) acl
      WHERE acl.grantee=0 AND acl.privilege_type=privilege AND acl.is_grantable)
    ELSE has_database_privilege(s.login,d.oid,privilege||' WITH GRANT OPTION') END
  ) ORDER BY privilege) FROM unnest(ARRAY['CONNECT','TEMPORARY','CREATE']) privilege),
  'direct',CASE WHEN s.login IS NULL THEN '[]'::jsonb ELSE coalesce((
    SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
    FROM aclexplode(coalesce(d.datacl,acldefault('d',d.datdba))) acl
    WHERE acl.grantee=(SELECT oid FROM pg_roles WHERE rolname=s.login)
    -- A duplicate explicit target CONNECT is part of the existing operation grant.
      AND NOT(d.datname='tullyelly_db' AND acl.privilege_type='CONNECT' AND NOT acl.is_grantable)
  ), '[]'::jsonb) END
 ) ORDER BY d.datname) AS value
 FROM pg_database d CROSS JOIN subject s WHERE d.datallowconn
),
schemas AS (
 SELECT jsonb_agg(jsonb_build_object('name',n.nspname,'owner',pg_get_userbyid(n.nspowner),
  'permissions',(SELECT jsonb_agg(jsonb_build_array(privilege,
    CASE WHEN s.login IS NULL THEN EXISTS(
      SELECT 1 FROM aclexplode(coalesce(n.nspacl,acldefault('n',n.nspowner))) acl
      WHERE acl.grantee=0 AND acl.privilege_type=privilege)
    ELSE has_schema_privilege(s.login,n.oid,privilege) END,
    CASE WHEN s.login IS NULL THEN EXISTS(
      SELECT 1 FROM aclexplode(coalesce(n.nspacl,acldefault('n',n.nspowner))) acl
      WHERE acl.grantee=0 AND acl.privilege_type=privilege AND acl.is_grantable)
    ELSE has_schema_privilege(s.login,n.oid,privilege||' WITH GRANT OPTION') END
  ) ORDER BY privilege) FROM unnest(ARRAY['USAGE','CREATE']) privilege),
  'direct',CASE WHEN s.login IS NULL THEN '[]'::jsonb ELSE coalesce((
    SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
    FROM aclexplode(coalesce(n.nspacl,acldefault('n',n.nspowner))) acl
    WHERE acl.grantee=(SELECT oid FROM pg_roles WHERE rolname=s.login)
  ), '[]'::jsonb) END
 ) ORDER BY n.nspname) AS value
 FROM pg_namespace n CROSS JOIN subject s
 WHERE n.nspname IN ('pg_catalog','information_schema','public')
),
relations AS (
 SELECT jsonb_agg(jsonb_build_object('schema',n.nspname,'name',c.relname,
  'kind',c.relkind,'owner',pg_get_userbyid(c.relowner),
  'public',coalesce((SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
    FROM aclexplode(coalesce(c.relacl,acldefault(CASE WHEN c.relkind='S' THEN 's'::"char" ELSE 'r'::"char" END,c.relowner))) acl WHERE acl.grantee=0),'[]'::jsonb),
  'direct',CASE WHEN s.login IS NULL THEN '[]'::jsonb ELSE coalesce((
    SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
    FROM aclexplode(coalesce(c.relacl,acldefault(CASE WHEN c.relkind='S' THEN 's'::"char" ELSE 'r'::"char" END,c.relowner))) acl
    WHERE acl.grantee=(SELECT oid FROM pg_roles WHERE rolname=s.login)
  ),'[]'::jsonb) END,
  'columns',coalesce((SELECT jsonb_agg(jsonb_build_array(a.attname,
    (SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable,acl.grantee=0) ORDER BY acl.privilege_type,acl.grantee)
     FROM aclexplode(a.attacl) acl WHERE acl.grantee=0 OR acl.grantee=(SELECT oid FROM pg_roles WHERE rolname=s.login))) ORDER BY a.attnum)
    FROM pg_attribute a WHERE a.attrelid=c.oid AND a.attnum>0 AND NOT a.attisdropped AND a.attacl IS NOT NULL),'[]'::jsonb)
 ) ORDER BY n.nspname,c.relname) AS value
 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace CROSS JOIN subject s
 WHERE n.nspname IN ('pg_catalog','information_schema') AND c.relkind IN ('r','p','v','m','f','S')
)
SELECT encode(sha256(convert_to(jsonb_build_object(
 'major',current_setting('server_version_num')::integer/10000,
 'functions',functions.value,'databases',databases.value,
 'schemas',schemas.value,'relations',relations.value)::text,'UTF8')),'hex') AS hash
FROM functions,databases,schemas,relations) native,(
WITH subject AS (SELECT 'experiences_lcs_owner'::name AS login),
functions AS (
 SELECT jsonb_agg(jsonb_build_object(
  'schema',n.nspname,'name',p.proname,'oid',p.oid::integer,
  'args',p.proargtypes::text,'returns',p.prorettype::integer,
  'owner',pg_get_userbyid(p.proowner),'definer',p.prosecdef,
  'volatile',p.provolatile,'config',p.proconfig,
  'body',encode(sha256(convert_to(p.prosrc,'UTF8')),'hex'),
  'execute',CASE WHEN s.login IS NULL THEN EXISTS(
    SELECT 1 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl
    WHERE acl.grantee=0 AND acl.privilege_type='EXECUTE')
    ELSE has_function_privilege(s.login,p.oid,'EXECUTE') END,
  'grant',CASE WHEN s.login IS NULL THEN EXISTS(
    SELECT 1 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl
    WHERE acl.grantee=0 AND acl.privilege_type='EXECUTE' AND acl.is_grantable)
    ELSE has_function_privilege(s.login,p.oid,'EXECUTE WITH GRANT OPTION') END,
  'direct',CASE WHEN s.login IS NULL THEN '[]'::jsonb ELSE coalesce((
    SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
    FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl
    WHERE acl.grantee=(SELECT oid FROM pg_roles WHERE rolname=s.login)), '[]'::jsonb) END
 ) ORDER BY n.nspname,p.oid) AS value
 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace CROSS JOIN subject s
 WHERE n.nspname IN ('pg_catalog','information_schema')
),
databases AS (
 SELECT jsonb_agg(jsonb_build_object('name',d.datname,'owner',pg_get_userbyid(d.datdba),
  'permissions',(SELECT jsonb_agg(jsonb_build_array(privilege,
    CASE WHEN s.login IS NULL THEN EXISTS(
      SELECT 1 FROM aclexplode(coalesce(d.datacl,acldefault('d',d.datdba))) acl
      WHERE acl.grantee=0 AND acl.privilege_type=privilege)
    ELSE has_database_privilege(s.login,d.oid,privilege) END,
    CASE WHEN s.login IS NULL THEN EXISTS(
      SELECT 1 FROM aclexplode(coalesce(d.datacl,acldefault('d',d.datdba))) acl
      WHERE acl.grantee=0 AND acl.privilege_type=privilege AND acl.is_grantable)
    ELSE has_database_privilege(s.login,d.oid,privilege||' WITH GRANT OPTION') END
  ) ORDER BY privilege) FROM unnest(ARRAY['CONNECT','TEMPORARY','CREATE']) privilege),
  'direct',CASE WHEN s.login IS NULL THEN '[]'::jsonb ELSE coalesce((
    SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
    FROM aclexplode(coalesce(d.datacl,acldefault('d',d.datdba))) acl
    WHERE acl.grantee=(SELECT oid FROM pg_roles WHERE rolname=s.login)
    -- A duplicate explicit target CONNECT is part of the existing operation grant.
      AND NOT(d.datname='tullyelly_db' AND acl.privilege_type='CONNECT' AND NOT acl.is_grantable)
  ), '[]'::jsonb) END
 ) ORDER BY d.datname) AS value
 FROM pg_database d CROSS JOIN subject s WHERE d.datallowconn
),
schemas AS (
 SELECT jsonb_agg(jsonb_build_object('name',n.nspname,'owner',pg_get_userbyid(n.nspowner),
  'permissions',(SELECT jsonb_agg(jsonb_build_array(privilege,
    CASE WHEN s.login IS NULL THEN EXISTS(
      SELECT 1 FROM aclexplode(coalesce(n.nspacl,acldefault('n',n.nspowner))) acl
      WHERE acl.grantee=0 AND acl.privilege_type=privilege)
    ELSE has_schema_privilege(s.login,n.oid,privilege) END,
    CASE WHEN s.login IS NULL THEN EXISTS(
      SELECT 1 FROM aclexplode(coalesce(n.nspacl,acldefault('n',n.nspowner))) acl
      WHERE acl.grantee=0 AND acl.privilege_type=privilege AND acl.is_grantable)
    ELSE has_schema_privilege(s.login,n.oid,privilege||' WITH GRANT OPTION') END
  ) ORDER BY privilege) FROM unnest(ARRAY['USAGE','CREATE']) privilege),
  'direct',CASE WHEN s.login IS NULL THEN '[]'::jsonb ELSE coalesce((
    SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
    FROM aclexplode(coalesce(n.nspacl,acldefault('n',n.nspowner))) acl
    WHERE acl.grantee=(SELECT oid FROM pg_roles WHERE rolname=s.login)
  ), '[]'::jsonb) END
 ) ORDER BY n.nspname) AS value
 FROM pg_namespace n CROSS JOIN subject s
 WHERE n.nspname IN ('pg_catalog','information_schema','public')
),
relations AS (
 SELECT jsonb_agg(jsonb_build_object('schema',n.nspname,'name',c.relname,
  'kind',c.relkind,'owner',pg_get_userbyid(c.relowner),
  'public',coalesce((SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
    FROM aclexplode(coalesce(c.relacl,acldefault(CASE WHEN c.relkind='S' THEN 's'::"char" ELSE 'r'::"char" END,c.relowner))) acl WHERE acl.grantee=0),'[]'::jsonb),
  'direct',CASE WHEN s.login IS NULL THEN '[]'::jsonb ELSE coalesce((
    SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
    FROM aclexplode(coalesce(c.relacl,acldefault(CASE WHEN c.relkind='S' THEN 's'::"char" ELSE 'r'::"char" END,c.relowner))) acl
    WHERE acl.grantee=(SELECT oid FROM pg_roles WHERE rolname=s.login)
  ),'[]'::jsonb) END,
  'columns',coalesce((SELECT jsonb_agg(jsonb_build_array(a.attname,
    (SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable,acl.grantee=0) ORDER BY acl.privilege_type,acl.grantee)
     FROM aclexplode(a.attacl) acl WHERE acl.grantee=0 OR acl.grantee=(SELECT oid FROM pg_roles WHERE rolname=s.login))) ORDER BY a.attnum)
    FROM pg_attribute a WHERE a.attrelid=c.oid AND a.attnum>0 AND NOT a.attisdropped AND a.attacl IS NOT NULL),'[]'::jsonb)
 ) ORDER BY n.nspname,c.relname) AS value
 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace CROSS JOIN subject s
 WHERE n.nspname IN ('pg_catalog','information_schema') AND c.relkind IN ('r','p','v','m','f','S')
)
SELECT encode(sha256(convert_to(jsonb_build_object(
 'major',current_setting('server_version_num')::integer/10000,
 'functions',functions.value,'databases',databases.value,
 'schemas',schemas.value,'relations',relations.value)::text,'UTF8')),'hex') AS hash
FROM functions,databases,schemas,relations) lcs_native,(SELECT encode(sha256(convert_to(coalesce(jsonb_agg(jsonb_build_object(
 'schema',n.nspname,'name',p.proname,'oid',p.oid::integer,'args',p.proargtypes::text,
 'returns',p.prorettype::integer,'owner',pg_get_userbyid(p.proowner),'definer',p.prosecdef,
 'config',p.proconfig,'body',encode(sha256(convert_to(p.prosrc,'UTF8')),'hex'),
 'execute',has_function_privilege('experiences_lcs_owner',p.oid,'EXECUTE'),
 'direct',coalesce((SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl WHERE acl.grantee=(SELECT oid FROM pg_roles WHERE rolname='experiences_lcs_owner')),'[]'::jsonb)
 ) ORDER BY n.nspname,p.oid),'[]'::jsonb)::text,'UTF8')),'hex') AS hash
 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
 WHERE n.nspname IN ('dojo','auth')) lcs,(
WITH subject AS (SELECT 'experiences_postal_owner'::name AS login),
functions AS (
 SELECT jsonb_agg(jsonb_build_object(
  'schema',n.nspname,'name',p.proname,'oid',p.oid::integer,
  'args',p.proargtypes::text,'returns',p.prorettype::integer,
  'owner',pg_get_userbyid(p.proowner),'definer',p.prosecdef,
  'volatile',p.provolatile,'config',p.proconfig,
  'body',encode(sha256(convert_to(p.prosrc,'UTF8')),'hex'),
  'execute',CASE WHEN s.login IS NULL THEN EXISTS(
    SELECT 1 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl
    WHERE acl.grantee=0 AND acl.privilege_type='EXECUTE')
    ELSE has_function_privilege(s.login,p.oid,'EXECUTE') END,
  'grant',CASE WHEN s.login IS NULL THEN EXISTS(
    SELECT 1 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl
    WHERE acl.grantee=0 AND acl.privilege_type='EXECUTE' AND acl.is_grantable)
    ELSE has_function_privilege(s.login,p.oid,'EXECUTE WITH GRANT OPTION') END,
  'direct',CASE WHEN s.login IS NULL THEN '[]'::jsonb ELSE coalesce((
    SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
    FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl
    WHERE acl.grantee=(SELECT oid FROM pg_roles WHERE rolname=s.login)), '[]'::jsonb) END
 ) ORDER BY n.nspname,p.oid) AS value
 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace CROSS JOIN subject s
 WHERE n.nspname IN ('pg_catalog','information_schema')
),
databases AS (
 SELECT jsonb_agg(jsonb_build_object('name',d.datname,'owner',pg_get_userbyid(d.datdba),
  'permissions',(SELECT jsonb_agg(jsonb_build_array(privilege,
    CASE WHEN s.login IS NULL THEN EXISTS(
      SELECT 1 FROM aclexplode(coalesce(d.datacl,acldefault('d',d.datdba))) acl
      WHERE acl.grantee=0 AND acl.privilege_type=privilege)
    ELSE has_database_privilege(s.login,d.oid,privilege) END,
    CASE WHEN s.login IS NULL THEN EXISTS(
      SELECT 1 FROM aclexplode(coalesce(d.datacl,acldefault('d',d.datdba))) acl
      WHERE acl.grantee=0 AND acl.privilege_type=privilege AND acl.is_grantable)
    ELSE has_database_privilege(s.login,d.oid,privilege||' WITH GRANT OPTION') END
  ) ORDER BY privilege) FROM unnest(ARRAY['CONNECT','TEMPORARY','CREATE']) privilege),
  'direct',CASE WHEN s.login IS NULL THEN '[]'::jsonb ELSE coalesce((
    SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
    FROM aclexplode(coalesce(d.datacl,acldefault('d',d.datdba))) acl
    WHERE acl.grantee=(SELECT oid FROM pg_roles WHERE rolname=s.login)
    -- A duplicate explicit target CONNECT is part of the existing operation grant.
      AND NOT(d.datname='tullyelly_db' AND acl.privilege_type='CONNECT' AND NOT acl.is_grantable)
  ), '[]'::jsonb) END
 ) ORDER BY d.datname) AS value
 FROM pg_database d CROSS JOIN subject s WHERE d.datallowconn
),
schemas AS (
 SELECT jsonb_agg(jsonb_build_object('name',n.nspname,'owner',pg_get_userbyid(n.nspowner),
  'permissions',(SELECT jsonb_agg(jsonb_build_array(privilege,
    CASE WHEN s.login IS NULL THEN EXISTS(
      SELECT 1 FROM aclexplode(coalesce(n.nspacl,acldefault('n',n.nspowner))) acl
      WHERE acl.grantee=0 AND acl.privilege_type=privilege)
    ELSE has_schema_privilege(s.login,n.oid,privilege) END,
    CASE WHEN s.login IS NULL THEN EXISTS(
      SELECT 1 FROM aclexplode(coalesce(n.nspacl,acldefault('n',n.nspowner))) acl
      WHERE acl.grantee=0 AND acl.privilege_type=privilege AND acl.is_grantable)
    ELSE has_schema_privilege(s.login,n.oid,privilege||' WITH GRANT OPTION') END
  ) ORDER BY privilege) FROM unnest(ARRAY['USAGE','CREATE']) privilege),
  'direct',CASE WHEN s.login IS NULL THEN '[]'::jsonb ELSE coalesce((
    SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
    FROM aclexplode(coalesce(n.nspacl,acldefault('n',n.nspowner))) acl
    WHERE acl.grantee=(SELECT oid FROM pg_roles WHERE rolname=s.login)
  ), '[]'::jsonb) END
 ) ORDER BY n.nspname) AS value
 FROM pg_namespace n CROSS JOIN subject s
 WHERE n.nspname IN ('pg_catalog','information_schema','public')
),
relations AS (
 SELECT jsonb_agg(jsonb_build_object('schema',n.nspname,'name',c.relname,
  'kind',c.relkind,'owner',pg_get_userbyid(c.relowner),
  'public',coalesce((SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
    FROM aclexplode(coalesce(c.relacl,acldefault(CASE WHEN c.relkind='S' THEN 's'::"char" ELSE 'r'::"char" END,c.relowner))) acl WHERE acl.grantee=0),'[]'::jsonb),
  'direct',CASE WHEN s.login IS NULL THEN '[]'::jsonb ELSE coalesce((
    SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
    FROM aclexplode(coalesce(c.relacl,acldefault(CASE WHEN c.relkind='S' THEN 's'::"char" ELSE 'r'::"char" END,c.relowner))) acl
    WHERE acl.grantee=(SELECT oid FROM pg_roles WHERE rolname=s.login)
  ),'[]'::jsonb) END,
  'columns',coalesce((SELECT jsonb_agg(jsonb_build_array(a.attname,
    (SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable,acl.grantee=0) ORDER BY acl.privilege_type,acl.grantee)
     FROM aclexplode(a.attacl) acl WHERE acl.grantee=0 OR acl.grantee=(SELECT oid FROM pg_roles WHERE rolname=s.login))) ORDER BY a.attnum)
    FROM pg_attribute a WHERE a.attrelid=c.oid AND a.attnum>0 AND NOT a.attisdropped AND a.attacl IS NOT NULL),'[]'::jsonb)
 ) ORDER BY n.nspname,c.relname) AS value
 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace CROSS JOIN subject s
 WHERE n.nspname IN ('pg_catalog','information_schema') AND c.relkind IN ('r','p','v','m','f','S')
)
SELECT encode(sha256(convert_to(jsonb_build_object(
 'major',current_setting('server_version_num')::integer/10000,
 'functions',functions.value,'databases',databases.value,
 'schemas',schemas.value,'relations',relations.value)::text,'UTF8')),'hex') AS hash
FROM functions,databases,schemas,relations) postal_native,(SELECT encode(sha256(convert_to(coalesce(jsonb_agg(jsonb_build_object(
 'schema',n.nspname,'name',p.proname,'oid',p.oid::integer,'args',p.proargtypes::text,
 'returns',p.prorettype::integer,'owner',pg_get_userbyid(p.proowner),'definer',p.prosecdef,
 'config',p.proconfig,'body',encode(sha256(convert_to(p.prosrc,'UTF8')),'hex'),
 'execute',has_function_privilege('experiences_postal_owner',p.oid,'EXECUTE'),
 'direct',coalesce((SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl WHERE acl.grantee=(SELECT oid FROM pg_roles WHERE rolname='experiences_postal_owner')),'[]'::jsonb)
 ) ORDER BY n.nspname,p.oid),'[]'::jsonb)::text,'UTF8')),'hex') AS hash
 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
 WHERE n.nspname IN ('dojo','auth')) postal) pins
 WHERE native='793a79a611960fa551d8656758b301abc72585a663c1b19162a33fe9a4a6b319'
 AND native=lcs_native AND native=postal_native
 AND lcs='448859b6a7b2588ab01b413b0cb24d238ced3fc1251643b96895ce6b934acc6f'
 AND postal='b58c11e129747c0d1f2e7f20595aa1490c854821251e28ea0085b98b3253a5e1')
 THEN RAISE EXCEPTION 'Experiences native or definer dependency mismatch'; END IF;
END $dependencies$;
DO $audit$ BEGIN
 IF (SELECT count(*) FROM dojo.audit_log WHERE request_id='WU-1662:experiences:dev:136')<>(current_setting('neon.branch_id')='br-crimson-fog-ae22ws22')::int
 OR EXISTS(SELECT FROM dojo.audit_log WHERE request_id='WU-1662:experiences:dev:136' AND
 (actor_user_id IS DISTINCT FROM '3139edc3-2957-4804-aabc-814070eab5d2' OR action IS DISTINCT FROM 'experiences.credential.rebind.v1'
 OR feature_key IS DISTINCT FROM 'experiences.credential.rebind.v1' OR effect IS DISTINCT FROM 'success'
 OR meta IS DISTINCT FROM jsonb_build_object('credential_phase','private-pending','enabled',false)))
 THEN RAISE EXCEPTION 'Unexpected enrollment audit'; END IF;
END $audit$;
DO $receipt$ BEGIN
 IF (SELECT count(*) FROM dojo.audit_log WHERE request_id='WU-1662:dev:136:recovery')<>(current_setting('neon.branch_id')='br-crimson-fog-ae22ws22')::int
 OR EXISTS(SELECT FROM dojo.audit_log WHERE request_id='WU-1662:dev:136:recovery' AND
 (actor_user_id IS DISTINCT FROM '3139edc3-2957-4804-aabc-814070eab5d2' OR action IS DISTINCT FROM 'experiences.credential.replacement.v1'
 OR feature_key IS DISTINCT FROM 'experiences.credential.replacement.v1' OR effect IS DISTINCT FROM 'success'
 OR meta IS DISTINCT FROM jsonb_build_object('enabled',false,'baseline',136,'host','pending')))
 THEN RAISE EXCEPTION 'Unexpected replacement receipt'; END IF;
END $receipt$;
COMMIT;
