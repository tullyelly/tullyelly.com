// WU-1662. Exact same read-only catalog predicate as the 130 ledger.
export const experiencesCatalog = `WITH roles AS (
 SELECT CASE current_setting('neon.branch_id') WHEN 'br-crimson-fog-ae22ws22' THEN 'experiences_runtime_dev' ELSE 'experiences_runtime_prod' END::regrole client,
 'experiences_lcs_owner'::regrole lcs,'experiences_postal_owner'::regrole postal
), expected(signature,owner_id,lf,crlf) AS (VALUES
('experiences_private.drain_v1()','tullyelly_admin'::regrole,'a199a5fca73a1c1e418234eb6a15f03958d7fde459c53b8f60aa18421b8f8ba6','98441bf6da9dbb05a95d08b62e515d6f491a4ef7491df5eddae94c0ca41c790c'),
('experiences_private.guard_v1(text,boolean)','tullyelly_admin'::regrole,'8e5e0d41896d007dbdc344428309827ad091e8573d4f0a5125742f97c8bb22be','23017f34c63c5fc95d97b700adf0eb2f0a7c25622109a5ba16f9548f69421fd4'),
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
 FROM expected e FULL JOIN actual a USING(signature)) AS verified FROM roles`;
