-- WU-1662. James only. Replaces any existing development password. Never run for rotation or a ledger retry.
-- Production checks only. Neither branch enables capture. Never insert a final credential here.
BEGIN;
SET LOCAL search_path=pg_catalog,pg_temp;
SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='30s';
SET LOCAL transaction_timeout='60s';
SELECT pg_advisory_xact_lock(hashtextextended('cipher:schema-migrations',0));
DO $target$
BEGIN
 IF current_database()<>'tullyelly_db' OR current_user<>'tullyelly_admin'
 OR coalesce(current_setting('neon.branch_id',true),'') NOT IN ('br-crimson-fog-ae22ws22','br-withered-snow-aea0yck6')
 OR NOT EXISTS (SELECT FROM dojo.schema_migration WHERE filename='128_lcs_dev_login.sql'
   AND checksum='454b3ef9018c6685487df297a80ab890306e8598c4a43604a392ffaa4653d034' AND checksum_algorithm='sha256' AND status='applied' AND applied_at IS NOT NULL AND error_message IS NULL)
 OR EXISTS (SELECT FROM dojo.schema_migration WHERE filename LIKE '128#_%' ESCAPE '#' AND filename<>'128_lcs_dev_login.sql')
 THEN RAISE EXCEPTION 'Wrong target, owner or predecessor'; END IF;
END $target$;
DO $boundary$
BEGIN
 IF NOT EXISTS(SELECT FROM dojo.schema_migration WHERE filename='114_xp_lcs_save_v1.sql'
 AND checksum='43685d9c8cbcc3661b6ad93d9f764b7a7099ec2cf240ffd95a6be6e14e31faf2' AND status='applied' AND error_message IS NULL)
 OR NOT EXISTS(SELECT FROM pg_proc WHERE oid='dojo.xp_lcs_save_v1(uuid,jsonb,text)'::regprocedure
 AND proowner=current_user::regrole AND NOT prosecdef AND proconfig=ARRAY['search_path=pg_catalog, pg_temp']
 AND encode(sha256(convert_to(prosrc,'UTF8')),'hex') IN (
   '2c12824c57f6c048398f8bd67f8d12b3bdc2928a6935f2849c6c019423ddbd75',
   'f80caccc44a5b94ec42256c756b185ae23652af81141ce1628933ab7fa225c9a'))
 OR EXISTS(SELECT FROM dojo.xp_lcs_receipt)
 OR (SELECT count(*) FROM dojo.xp_reviewer WHERE identity_kind='owner')<>1
 OR EXISTS(SELECT FROM pg_class c WHERE relnamespace='dojo'::regnamespace AND left(relname,3)='xp_' AND
 (relowner<>current_user::regrole OR relrowsecurity OR EXISTS(SELECT FROM pg_trigger WHERE tgrelid=c.oid AND NOT tgisinternal)))
 THEN RAISE EXCEPTION '124 prerequisite, owner, trigger, RLS or receipt mismatch'; END IF;
 IF EXISTS ((WITH facts AS (
 SELECT CASE WHEN n.nspname IN ('pg_catalog','information_schema') THEN 'native' ELSE 'application' END scope,
 jsonb_build_array('proc',n.nspname,p.proname,p.proargtypes::text,p.prosecdef,p.proowner::regrole::text,coalesce(a.is_grantable,false),a.privilege_type,CASE WHEN p.prosecdef THEN encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') END) fact
 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace LEFT JOIN LATERAL aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a ON a.grantee=0
 WHERE n.nspname !~ '^pg_(toast|temp)' AND n.nspname NOT IN ('xp_lcs_api','xp_lcs_private')
 UNION ALL SELECT 'platform',jsonb_build_array('database',d.datname,a.privilege_type,a.is_grantable) FROM pg_database d CROSS JOIN LATERAL aclexplode(coalesce(d.datacl,acldefault('d',d.datdba))) a WHERE a.grantee=0
 UNION ALL SELECT 'platform',jsonb_build_array('schema',n.nspname,a.privilege_type,a.is_grantable) FROM pg_namespace n CROSS JOIN LATERAL aclexplode(coalesce(n.nspacl,acldefault('n',n.nspowner))) a WHERE a.grantee=0 AND n.nspname !~ '^pg_(toast|temp)'
 UNION ALL SELECT 'platform',jsonb_build_array('default',to_jsonb(d)) FROM pg_default_acl d
 UNION ALL SELECT 'platform',jsonb_build_array('relation',n.nspname,c.relname,a.privilege_type,a.is_grantable) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace CROSS JOIN LATERAL aclexplode(c.relacl) a WHERE a.grantee=0 AND n.nspname !~ '^pg_(toast|temp)'
 UNION ALL SELECT 'platform',jsonb_build_array('column',n.nspname,c.relname,t.attname,a.privilege_type,a.is_grantable) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace JOIN pg_attribute t ON t.attrelid=c.oid CROSS JOIN LATERAL aclexplode(t.attacl) a WHERE a.grantee=0 AND n.nspname !~ '^pg_(toast|temp)'
) SELECT scope,count(*) n,encode(sha256(convert_to(jsonb_agg(fact ORDER BY fact::text COLLATE "C")::text,'UTF8')),'hex') digest FROM facts GROUP BY scope)
 EXCEPT VALUES
 ('native',3330,'d635d156a3f8c15ed1ea2d695843dfecdf2922ee294aab1a5afe6d3a716d98b4'),
 ('platform',219,'4803295bc7b93ab3abb095b1ccebd62c467a407b5a6ab64123866213808e7dcc'),
 ('application',98,'e4231beae2b474c3e5bf40adf19d7322713072ebac649ebe912f6f9323f79ebd'))
 THEN RAISE EXCEPTION '124 native, default or application policy drift'; END IF;
END $boundary$;
DO $verify$
DECLARE runtime name:=CASE current_setting('neon.branch_id') WHEN 'br-crimson-fog-ae22ws22' THEN 'xp_lcs_runtime_dev' ELSE 'xp_lcs_runtime_prod' END;
 owner_id oid:='xp_lcs_owner'::regrole;
 login_id oid:=runtime::regrole;
BEGIN
 IF (SELECT count(*) FROM pg_roles WHERE left(rolname,7)='xp_lcs_')<>2
 OR EXISTS(SELECT FROM pg_roles WHERE oid IN(owner_id,login_id) AND
 (rolcanlogin IS DISTINCT FROM (oid=login_id AND runtime='xp_lcs_runtime_dev') OR rolsuper OR rolcreatedb OR rolcreaterole OR rolinherit OR rolreplication OR rolbypassrls OR rolconfig IS NOT NULL OR (oid=login_id AND rolconnlimit<>2)))
 OR EXISTS(SELECT FROM pg_auth_members WHERE member IN(owner_id,login_id) OR
 (roleid IN(owner_id,login_id) AND (member<>current_user::regrole OR grantor<>'cloud_admin'::regrole OR NOT admin_option OR inherit_option OR set_option)))
 OR (SELECT count(*) FROM pg_auth_members WHERE roleid IN(owner_id,login_id))<>2
 THEN RAISE EXCEPTION '124 unexpected role capabilities or delegation'; END IF;
 IF NOT EXISTS(SELECT FROM xp_lcs_private.control WHERE singleton AND branch_id=current_setting('neon.branch_id') AND login=runtime AND NOT enabled AND expires_at IS NULL AND enrolled_at IS NULL)
 OR NOT EXISTS(SELECT FROM pg_constraint WHERE conrelid='xp_lcs_private.control'::regclass AND conname='lcs_finite_window' AND contype='c' AND convalidated)
 OR (EXISTS(SELECT FROM pg_constraint WHERE conrelid='xp_lcs_private.control'::regclass AND conname='lcs_pending_enrollment' AND convalidated)) IS DISTINCT FROM (runtime='xp_lcs_runtime_prod')
 OR NOT EXISTS(SELECT FROM pg_attribute WHERE attrelid='xp_lcs_private.control'::regclass AND attname='enrolled_at' AND atttypid='timestamptz'::regtype AND NOT atthasdef AND attacl IS NULL AND NOT attisdropped)
 OR has_schema_privilege(login_id,'dojo','USAGE') OR has_schema_privilege(login_id,'xp_lcs_private','USAGE')
 OR NOT has_schema_privilege(login_id,'xp_lcs_api','USAGE')
 OR EXISTS(SELECT FROM pg_namespace n WHERE nspname IN ('xp_lcs_api','xp_lcs_private') AND
 (nspowner<>current_user::regrole OR has_schema_privilege(owner_id,n.oid,'CREATE') OR EXISTS(SELECT FROM aclexplode(nspacl) a WHERE a.grantee<>nspowner AND
 (a.grantee NOT IN (owner_id,login_id) OR a.privilege_type<>'USAGE' OR a.is_grantable))))
 OR NOT has_schema_privilege(owner_id,'xp_lcs_private','USAGE')
 OR NOT has_schema_privilege(owner_id,'xp_lcs_api','USAGE')
 OR NOT has_schema_privilege(owner_id,'dojo','USAGE')
 OR NOT has_table_privilege(owner_id,'xp_lcs_private.control','SELECT')
 OR EXISTS(SELECT FROM pg_class c CROSS JOIN LATERAL aclexplode(c.relacl) a WHERE c.oid='xp_lcs_private.control'::regclass AND a.grantee<>c.relowner AND
 (a.grantee<>owner_id OR a.privilege_type<>'SELECT' OR a.is_grantable))
 THEN RAISE EXCEPTION '124 unexpected control or schema rights'; END IF;
 IF (WITH rights AS (
 SELECT c.relname||'.:'||a.privilege_type AS item,a.grantee,a.grantor,a.is_grantable
 FROM pg_class c CROSS JOIN LATERAL aclexplode(c.relacl) a
 WHERE c.relnamespace='dojo'::regnamespace AND left(c.relname,3)='xp_' AND a.grantee<>c.relowner
 UNION ALL
 SELECT c.relname||'.'||t.attname||':'||a.privilege_type,a.grantee,a.grantor,a.is_grantable
 FROM pg_class c JOIN pg_attribute t ON t.attrelid=c.oid CROSS JOIN LATERAL aclexplode(t.attacl) a
 WHERE c.relnamespace='dojo'::regnamespace AND left(c.relname,3)='xp_'
) SELECT coalesce(array_agg(item ORDER BY item COLLATE "C"),ARRAY[]::text[]) = ARRAY[
 'xp_answer.:INSERT',
 'xp_answer.code:SELECT',
 'xp_answer.opinion:SELECT',
 'xp_answer.revision:SELECT',
 'xp_answer.value:SELECT',
 'xp_event.actor:INSERT',
 'xp_event.id:SELECT',
 'xp_event.kind:INSERT',
 'xp_event.occurred_on:INSERT',
 'xp_event.occurred_on:SELECT',
 'xp_event.stop:INSERT',
 'xp_event.stop:SELECT',
 'xp_event.subject:INSERT',
 'xp_event.subject:SELECT',
 'xp_event.withdrawn_at:SELECT',
 'xp_lcs_receipt.:SELECT',
 'xp_lcs_receipt.digest:INSERT',
 'xp_lcs_receipt.request_id:INSERT',
 'xp_lcs_receipt.response:INSERT',
 'xp_lot.id:SELECT',
 'xp_lot.lot_key:INSERT',
 'xp_lot.lot_key:SELECT',
 'xp_lot.quantity:INSERT',
 'xp_lot.quantity:SELECT',
 'xp_lot.visit:INSERT',
 'xp_lot.visit:SELECT',
 'xp_opinion.event:INSERT',
 'xp_opinion.event:SELECT',
 'xp_opinion.id:SELECT',
 'xp_opinion.kind:INSERT',
 'xp_opinion.reviewer:INSERT',
 'xp_opinion.reviewer:SELECT',
 'xp_opinion.subject:INSERT',
 'xp_reviewer.id:SELECT',
 'xp_reviewer.identity_kind:SELECT',
 'xp_revision.actor:INSERT',
 'xp_revision.answer_code:INSERT',
 'xp_revision.answer_version:INSERT',
 'xp_revision.effective_on:INSERT',
 'xp_revision.effective_on:SELECT',
 'xp_revision.kind:INSERT',
 'xp_revision.opinion:INSERT',
 'xp_revision.opinion:SELECT',
 'xp_revision.revision:INSERT',
 'xp_revision.revision:SELECT',
 'xp_revision.score:INSERT',
 'xp_revision.score:SELECT',
 'xp_shop_report.:INSERT',
 'xp_shop_report.:SELECT',
 'xp_subject.id:SELECT',
 'xp_subject.id:UPDATE',
 'xp_subject.kind:SELECT',
 'xp_subject.retired_at:SELECT',
 'xp_visit.day:INSERT',
 'xp_visit.day:SELECT',
 'xp_visit.event:INSERT',
 'xp_visit.event:SELECT',
 'xp_visit.subject:INSERT',
 'xp_visit.subject:SELECT'] AND bool_and(grantee='xp_lcs_owner'::regrole AND grantor='tullyelly_admin'::regrole AND NOT is_grantable) FROM rights) IS DISTINCT FROM true
 OR NOT has_function_privilege(owner_id,'dojo.xp_lcs_save_v1(uuid,jsonb,text)','EXECUTE')
 OR EXISTS(SELECT FROM pg_proc p CROSS JOIN LATERAL aclexplode(p.proacl) a WHERE p.oid='dojo.xp_lcs_save_v1(uuid,jsonb,text)'::regprocedure AND a.grantee<>p.proowner AND (a.grantee<>owner_id OR a.is_grantable))
 THEN RAISE EXCEPTION '124 unexpected direct LCS dependency privileges'; END IF;
 IF (SELECT count(*) FROM pg_proc WHERE pronamespace IN ('xp_lcs_private'::regnamespace,'xp_lcs_api'::regnamespace))<>5
 OR EXISTS(SELECT FROM pg_proc p WHERE p.pronamespace IN ('xp_lcs_private'::regnamespace,'xp_lcs_api'::regnamespace) AND
 (p.proowner<>owner_id OR NOT p.prosecdef OR p.prolang<>(SELECT oid FROM pg_language WHERE lanname='plpgsql')
 OR p.proconfig IS DISTINCT FROM ARRAY['search_path=pg_catalog, pg_temp'] OR p.proacl IS NULL
 OR has_function_privilege(login_id,p.oid,'EXECUTE')<>(p.pronamespace='xp_lcs_api'::regnamespace)
 OR EXISTS(SELECT FROM aclexplode(p.proacl) a WHERE a.grantee<>owner_id AND (a.grantee<>login_id OR a.is_grantable))))
 THEN RAISE EXCEPTION '124 unexpected API grants, ownership or execution mode'; END IF;
 IF NOT EXISTS(SELECT FROM pg_proc WHERE oid='xp_lcs_private.authorize_v1()'::regprocedure AND encode(sha256(convert_to(prosrc,'UTF8')),'hex') IN ('41a928e6025526d01183c12c4805a9b25681658b62eda562bd7136870b0f319c','9751291179bdf94ed691d7f5700248f68094722ee8181c5b6fab21fa76f4c24f'))
 THEN RAISE EXCEPTION '124 xp_lcs_private.authorize_v1 body mismatch'; END IF;
 IF NOT EXISTS(SELECT FROM pg_proc WHERE oid='xp_lcs_api.health_v1()'::regprocedure AND encode(sha256(convert_to(prosrc,'UTF8')),'hex') IN ('838f07da357f9f0ffea06b872f28d822b985eb15892ff264d558544f7ab6a7ec','e59c6f77e4d1f5e96d4bed8f121feaa67ed1dfa947432d5596a4f592ba1fd531'))
 THEN RAISE EXCEPTION '125 health_v1 source mismatch'; END IF;
 IF NOT EXISTS(SELECT FROM pg_proc WHERE oid='xp_lcs_api.commit_check_v1(uuid,text)'::regprocedure AND encode(sha256(convert_to(prosrc,'UTF8')),'hex') IN ('c7dd4827ce46920fca4e0ad4528070c7f74aae59d8d30cfeae3199ffdb9b8b61','6b5dc4dcbb3f1f607685731032dc2f9190d9eeb3f84fcc2abbf9a39202803bc6'))
 THEN RAISE EXCEPTION '125 commit_check_v1 source mismatch'; END IF;
 IF NOT EXISTS(SELECT FROM pg_proc WHERE oid='xp_lcs_api.save_v1(uuid,jsonb,text)'::regprocedure AND encode(sha256(convert_to(prosrc,'UTF8')),'hex') IN ('80d9ff9de583c7209f38df19a8b4b278bfc496ecb066ad7eace46f2c6f8264c2','6598001520ca67f8221609743e80abad69577aec77e5deab5db9a1b5e0cb3361'))
 THEN RAISE EXCEPTION '125 save_v1 source mismatch'; END IF;
 IF NOT EXISTS(SELECT FROM pg_proc WHERE oid='xp_lcs_api.read_v1(uuid,jsonb)'::regprocedure AND encode(sha256(convert_to(prosrc,'UTF8')),'hex') IN ('ea00a821ec1b02e3387b2a0fb38c9c7ce4a207bb23ce963bc1fe997e9cf85324','114c88d0ae89799465e8ae1a69a4c394501e48bcf93ea52ced4f6b94c51d0deb'))
 THEN RAISE EXCEPTION '125 read_v1 source mismatch'; END IF;
 IF EXISTS(SELECT FROM xp_lcs_private.save_audit)
 OR NOT EXISTS(SELECT FROM pg_class WHERE oid='xp_lcs_private.save_audit'::regclass AND relowner=current_user::regrole AND NOT relrowsecurity AND relkind='r')
 OR (SELECT count(*) FROM pg_constraint WHERE conrelid='xp_lcs_private.save_audit'::regclass AND convalidated AND contype IN ('p','u','c','f'))<>5
 OR EXISTS(SELECT FROM pg_trigger WHERE tgrelid='xp_lcs_private.save_audit'::regclass AND NOT tgisinternal)
 OR NOT has_table_privilege(owner_id,'xp_lcs_private.save_audit','SELECT')
 OR EXISTS(SELECT FROM pg_class c CROSS JOIN LATERAL aclexplode(c.relacl) a WHERE c.oid='xp_lcs_private.save_audit'::regclass
 AND a.grantee<>c.relowner AND (a.grantee<>owner_id OR a.privilege_type<>'SELECT' OR a.is_grantable))
 OR (SELECT array_agg(t.attname::text||':'||a.privilege_type ORDER BY t.attname::text COLLATE "C")
 FROM pg_attribute t CROSS JOIN LATERAL aclexplode(t.attacl) a
 WHERE t.attrelid IN ('xp_lcs_private.save_audit'::regclass,'xp_lcs_private.control'::regclass)
 AND a.grantee=owner_id AND NOT a.is_grantable AND a.grantor=current_user::regrole)
 IS DISTINCT FROM ARRAY['fingerprint:INSERT','request_id:INSERT','singleton:UPDATE','visit:INSERT']
 OR EXISTS(SELECT FROM pg_attribute t CROSS JOIN LATERAL aclexplode(t.attacl) a
 WHERE t.attrelid IN ('xp_lcs_private.save_audit'::regclass,'xp_lcs_private.control'::regclass)
 AND (a.grantee<>owner_id OR a.is_grantable OR a.grantor<>current_user::regrole))
 THEN RAISE EXCEPTION '125 unexpected audit data, constraints or access'; END IF;
END $verify$;
DO $login_boundary$
DECLARE runtime oid;
BEGIN
 SELECT login::regrole INTO STRICT runtime FROM xp_lcs_private.control;
 IF EXISTS(SELECT FROM pg_stat_activity WHERE usesysid=runtime)
 OR EXISTS(SELECT FROM pg_db_role_setting WHERE setrole=runtime)
 OR EXISTS(SELECT FROM pg_auth_members WHERE member=runtime OR roleid=runtime AND member<>current_user::regrole)
 OR EXISTS(SELECT FROM pg_shdepend d WHERE refclassid='pg_authid'::regclass AND refobjid=runtime
 AND dbid IN (0,(SELECT oid FROM pg_database WHERE datname=current_database()))
 AND NOT (deptype='a' AND objsubid=0 AND
 ((classid='pg_namespace'::regclass AND objid='xp_lcs_api'::regnamespace)
 OR (classid='pg_proc'::regclass AND objid IN
 ('xp_lcs_api.health_v1()'::regprocedure,'xp_lcs_api.read_v1(uuid,jsonb)'::regprocedure,
 'xp_lcs_api.save_v1(uuid,jsonb,text)'::regprocedure,'xp_lcs_api.commit_check_v1(uuid,text)'::regprocedure)))))
 OR EXISTS(SELECT FROM pg_proc WHERE pronamespace IN ('xp_lcs_api'::regnamespace,'xp_lcs_private'::regnamespace)
 AND (provolatile<>'v' OR proparallel<>'u' OR proleakproof OR prokind<>'f'))
 OR EXISTS(SELECT FROM pg_roles WHERE oid='xp_lcs_owner'::regrole AND rolvaliduntil IS NOT NULL)
 THEN RAISE EXCEPTION '128 active sessions, role settings, permissions or routine drift'; END IF;
END $login_boundary$;
DO $expiry$ BEGIN
 IF NOT EXISTS(SELECT FROM pg_roles r JOIN xp_lcs_private.control c ON c.login=r.rolname
 WHERE NOT c.enabled AND c.enrolled_at IS NULL AND c.expires_at IS NULL AND
 CASE WHEN current_setting('neon.branch_id')='br-crimson-fog-ae22ws22'
 THEN r.rolname='xp_lcs_runtime_dev' AND r.rolcanlogin AND isfinite(r.rolvaliduntil)
 AND r.rolvaliduntil>clock_timestamp() AND r.rolvaliduntil<=clock_timestamp()+interval '2160 hours'
 ELSE r.rolname='xp_lcs_runtime_prod' AND NOT r.rolcanlogin AND r.rolvaliduntil IS NULL END)
 THEN RAISE EXCEPTION '128 unexpected login, window or activation'; END IF;
END $expiry$;
DO $initial$
BEGIN
 IF EXISTS(SELECT FROM dojo.schema_migration WHERE filename LIKE '129%')
 OR EXISTS(SELECT FROM dojo.audit_log WHERE action='lcs.credential.bootstrap.v1' OR request_id='WU-1662:credential-bootstrap:br-crimson-fog-ae22ws22')
 THEN RAISE EXCEPTION '129 occupied or initial bootstrap already performed; never replay'; END IF;
 IF NOT EXISTS(SELECT FROM pg_class WHERE oid='dojo.audit_log'::regclass AND relowner=current_user::regrole AND NOT relrowsecurity)
 OR EXISTS(SELECT FROM pg_trigger WHERE tgrelid='dojo.audit_log'::regclass AND NOT tgisinternal)
 OR NOT EXISTS(SELECT FROM pg_roles WHERE rolname=current_user AND rolcreaterole)
 OR NOT EXISTS(SELECT FROM auth.users WHERE id='3139edc3-2957-4804-aabc-814070eab5d2')
 THEN RAISE EXCEPTION '129 audit or operator mismatch'; END IF;
 PERFORM set_config('migration.lcs_existing',(SELECT encode(sha256(convert_to(jsonb_build_array(
 (SELECT jsonb_agg(to_jsonb(c) ORDER BY singleton) FROM automation_private.control c),
 (SELECT jsonb_agg(to_jsonb(c) ORDER BY singleton) FROM cardattack_private.control c),
 (SELECT jsonb_agg(to_jsonb(c) ORDER BY login) FROM automation_private.client c),
 (SELECT jsonb_agg(to_jsonb(c) ORDER BY login) FROM cardattack_private.client c),
 (SELECT jsonb_agg(to_jsonb(c) ORDER BY request_id) FROM automation_private.receipt c),
 (SELECT jsonb_agg(to_jsonb(c) ORDER BY request_id) FROM cardattack_private.receipt c),
 (SELECT jsonb_agg(to_jsonb(c) ORDER BY oid) FROM pg_roles c WHERE rolname ~ '^(bricks|cardattack)_'),
 (SELECT jsonb_agg(to_jsonb(c) ORDER BY oid) FROM pg_auth_members c WHERE roleid::regrole::text ~ '^(bricks|cardattack)_')
 )::text,'UTF8')),'hex')),true);

END $initial$;
DO $bootstrap$
DECLARE deadline timestamptz; disposable text;
BEGIN
 IF current_setting('neon.branch_id')='br-crimson-fog-ae22ws22' THEN
  PERFORM 1 FROM xp_lcs_private.control WHERE singleton AND NOT enabled AND expires_at IS NULL AND enrolled_at IS NULL
   AND branch_id='br-crimson-fog-ae22ws22' AND login='xp_lcs_runtime_dev' FOR UPDATE;
  IF NOT FOUND OR current_setting('password_encryption')<>'scram-sha-256' THEN
   RAISE EXCEPTION '129 requires disabled development control and SCRAM'; END IF;
  SELECT rolvaliduntil INTO STRICT deadline FROM pg_roles
   WHERE rolname='xp_lcs_runtime_dev' AND rolcanlogin AND rolvaliduntil>clock_timestamp();
  -- Initial unused login only. Never supply a final password in this file.
  disposable:=replace(gen_random_uuid()::text||gen_random_uuid()::text,'-','');
  EXECUTE format('ALTER ROLE xp_lcs_runtime_dev PASSWORD %L',disposable);
  disposable:=NULL;
  INSERT INTO dojo.audit_log(actor_user_id,action,feature_key,request_id,effect,meta)
  VALUES('3139edc3-2957-4804-aabc-814070eab5d2','lcs.credential.bootstrap.v1','lcs.credential.bootstrap.v1',
   'WU-1662:credential-bootstrap:br-crimson-fog-ae22ws22','success',
   jsonb_build_object('branch_id','br-crimson-fog-ae22ws22','login','xp_lcs_runtime_dev',
   'credential_phase','temporary-only','final_credential_provisioned',false,'valid_until_epoch',extract(epoch FROM deadline)));
 END IF;
END $bootstrap$;
SET LOCAL search_path=pg_catalog,pg_temp;
SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='30s';
SET LOCAL transaction_timeout='60s';
SELECT pg_advisory_xact_lock(hashtextextended('cipher:schema-migrations',0));
DO $target$
BEGIN
 IF current_database()<>'tullyelly_db' OR current_user<>'tullyelly_admin'
 OR coalesce(current_setting('neon.branch_id',true),'') NOT IN ('br-crimson-fog-ae22ws22','br-withered-snow-aea0yck6')
 OR NOT EXISTS (SELECT FROM dojo.schema_migration WHERE filename='128_lcs_dev_login.sql'
   AND checksum='454b3ef9018c6685487df297a80ab890306e8598c4a43604a392ffaa4653d034' AND checksum_algorithm='sha256' AND status='applied' AND applied_at IS NOT NULL AND error_message IS NULL)
 OR EXISTS (SELECT FROM dojo.schema_migration WHERE filename LIKE '128#_%' ESCAPE '#' AND filename<>'128_lcs_dev_login.sql')
 THEN RAISE EXCEPTION 'Wrong target, owner or predecessor'; END IF;
END $target$;
DO $boundary$
BEGIN
 IF NOT EXISTS(SELECT FROM dojo.schema_migration WHERE filename='114_xp_lcs_save_v1.sql'
 AND checksum='43685d9c8cbcc3661b6ad93d9f764b7a7099ec2cf240ffd95a6be6e14e31faf2' AND status='applied' AND error_message IS NULL)
 OR NOT EXISTS(SELECT FROM pg_proc WHERE oid='dojo.xp_lcs_save_v1(uuid,jsonb,text)'::regprocedure
 AND proowner=current_user::regrole AND NOT prosecdef AND proconfig=ARRAY['search_path=pg_catalog, pg_temp']
 AND encode(sha256(convert_to(prosrc,'UTF8')),'hex') IN (
   '2c12824c57f6c048398f8bd67f8d12b3bdc2928a6935f2849c6c019423ddbd75',
   'f80caccc44a5b94ec42256c756b185ae23652af81141ce1628933ab7fa225c9a'))
 OR EXISTS(SELECT FROM dojo.xp_lcs_receipt)
 OR (SELECT count(*) FROM dojo.xp_reviewer WHERE identity_kind='owner')<>1
 OR EXISTS(SELECT FROM pg_class c WHERE relnamespace='dojo'::regnamespace AND left(relname,3)='xp_' AND
 (relowner<>current_user::regrole OR relrowsecurity OR EXISTS(SELECT FROM pg_trigger WHERE tgrelid=c.oid AND NOT tgisinternal)))
 THEN RAISE EXCEPTION '124 prerequisite, owner, trigger, RLS or receipt mismatch'; END IF;
 IF EXISTS ((WITH facts AS (
 SELECT CASE WHEN n.nspname IN ('pg_catalog','information_schema') THEN 'native' ELSE 'application' END scope,
 jsonb_build_array('proc',n.nspname,p.proname,p.proargtypes::text,p.prosecdef,p.proowner::regrole::text,coalesce(a.is_grantable,false),a.privilege_type,CASE WHEN p.prosecdef THEN encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') END) fact
 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace LEFT JOIN LATERAL aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a ON a.grantee=0
 WHERE n.nspname !~ '^pg_(toast|temp)' AND n.nspname NOT IN ('xp_lcs_api','xp_lcs_private')
 UNION ALL SELECT 'platform',jsonb_build_array('database',d.datname,a.privilege_type,a.is_grantable) FROM pg_database d CROSS JOIN LATERAL aclexplode(coalesce(d.datacl,acldefault('d',d.datdba))) a WHERE a.grantee=0
 UNION ALL SELECT 'platform',jsonb_build_array('schema',n.nspname,a.privilege_type,a.is_grantable) FROM pg_namespace n CROSS JOIN LATERAL aclexplode(coalesce(n.nspacl,acldefault('n',n.nspowner))) a WHERE a.grantee=0 AND n.nspname !~ '^pg_(toast|temp)'
 UNION ALL SELECT 'platform',jsonb_build_array('default',to_jsonb(d)) FROM pg_default_acl d
 UNION ALL SELECT 'platform',jsonb_build_array('relation',n.nspname,c.relname,a.privilege_type,a.is_grantable) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace CROSS JOIN LATERAL aclexplode(c.relacl) a WHERE a.grantee=0 AND n.nspname !~ '^pg_(toast|temp)'
 UNION ALL SELECT 'platform',jsonb_build_array('column',n.nspname,c.relname,t.attname,a.privilege_type,a.is_grantable) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace JOIN pg_attribute t ON t.attrelid=c.oid CROSS JOIN LATERAL aclexplode(t.attacl) a WHERE a.grantee=0 AND n.nspname !~ '^pg_(toast|temp)'
) SELECT scope,count(*) n,encode(sha256(convert_to(jsonb_agg(fact ORDER BY fact::text COLLATE "C")::text,'UTF8')),'hex') digest FROM facts GROUP BY scope)
 EXCEPT VALUES
 ('native',3330,'d635d156a3f8c15ed1ea2d695843dfecdf2922ee294aab1a5afe6d3a716d98b4'),
 ('platform',219,'4803295bc7b93ab3abb095b1ccebd62c467a407b5a6ab64123866213808e7dcc'),
 ('application',98,'e4231beae2b474c3e5bf40adf19d7322713072ebac649ebe912f6f9323f79ebd'))
 THEN RAISE EXCEPTION '124 native, default or application policy drift'; END IF;
END $boundary$;
DO $verify$
DECLARE runtime name:=CASE current_setting('neon.branch_id') WHEN 'br-crimson-fog-ae22ws22' THEN 'xp_lcs_runtime_dev' ELSE 'xp_lcs_runtime_prod' END;
 owner_id oid:='xp_lcs_owner'::regrole;
 login_id oid:=runtime::regrole;
BEGIN
 IF (SELECT count(*) FROM pg_roles WHERE left(rolname,7)='xp_lcs_')<>2
 OR EXISTS(SELECT FROM pg_roles WHERE oid IN(owner_id,login_id) AND
 (rolcanlogin IS DISTINCT FROM (oid=login_id AND runtime='xp_lcs_runtime_dev') OR rolsuper OR rolcreatedb OR rolcreaterole OR rolinherit OR rolreplication OR rolbypassrls OR rolconfig IS NOT NULL OR (oid=login_id AND rolconnlimit<>2)))
 OR EXISTS(SELECT FROM pg_auth_members WHERE member IN(owner_id,login_id) OR
 (roleid IN(owner_id,login_id) AND (member<>current_user::regrole OR grantor<>'cloud_admin'::regrole OR NOT admin_option OR inherit_option OR set_option)))
 OR (SELECT count(*) FROM pg_auth_members WHERE roleid IN(owner_id,login_id))<>2
 THEN RAISE EXCEPTION '124 unexpected role capabilities or delegation'; END IF;
 IF NOT EXISTS(SELECT FROM xp_lcs_private.control WHERE singleton AND branch_id=current_setting('neon.branch_id') AND login=runtime AND NOT enabled AND expires_at IS NULL AND enrolled_at IS NULL)
 OR NOT EXISTS(SELECT FROM pg_constraint WHERE conrelid='xp_lcs_private.control'::regclass AND conname='lcs_finite_window' AND contype='c' AND convalidated)
 OR (EXISTS(SELECT FROM pg_constraint WHERE conrelid='xp_lcs_private.control'::regclass AND conname='lcs_pending_enrollment' AND convalidated)) IS DISTINCT FROM (runtime='xp_lcs_runtime_prod')
 OR NOT EXISTS(SELECT FROM pg_attribute WHERE attrelid='xp_lcs_private.control'::regclass AND attname='enrolled_at' AND atttypid='timestamptz'::regtype AND NOT atthasdef AND attacl IS NULL AND NOT attisdropped)
 OR has_schema_privilege(login_id,'dojo','USAGE') OR has_schema_privilege(login_id,'xp_lcs_private','USAGE')
 OR NOT has_schema_privilege(login_id,'xp_lcs_api','USAGE')
 OR EXISTS(SELECT FROM pg_namespace n WHERE nspname IN ('xp_lcs_api','xp_lcs_private') AND
 (nspowner<>current_user::regrole OR has_schema_privilege(owner_id,n.oid,'CREATE') OR EXISTS(SELECT FROM aclexplode(nspacl) a WHERE a.grantee<>nspowner AND
 (a.grantee NOT IN (owner_id,login_id) OR a.privilege_type<>'USAGE' OR a.is_grantable))))
 OR NOT has_schema_privilege(owner_id,'xp_lcs_private','USAGE')
 OR NOT has_schema_privilege(owner_id,'xp_lcs_api','USAGE')
 OR NOT has_schema_privilege(owner_id,'dojo','USAGE')
 OR NOT has_table_privilege(owner_id,'xp_lcs_private.control','SELECT')
 OR EXISTS(SELECT FROM pg_class c CROSS JOIN LATERAL aclexplode(c.relacl) a WHERE c.oid='xp_lcs_private.control'::regclass AND a.grantee<>c.relowner AND
 (a.grantee<>owner_id OR a.privilege_type<>'SELECT' OR a.is_grantable))
 THEN RAISE EXCEPTION '124 unexpected control or schema rights'; END IF;
 IF (WITH rights AS (
 SELECT c.relname||'.:'||a.privilege_type AS item,a.grantee,a.grantor,a.is_grantable
 FROM pg_class c CROSS JOIN LATERAL aclexplode(c.relacl) a
 WHERE c.relnamespace='dojo'::regnamespace AND left(c.relname,3)='xp_' AND a.grantee<>c.relowner
 UNION ALL
 SELECT c.relname||'.'||t.attname||':'||a.privilege_type,a.grantee,a.grantor,a.is_grantable
 FROM pg_class c JOIN pg_attribute t ON t.attrelid=c.oid CROSS JOIN LATERAL aclexplode(t.attacl) a
 WHERE c.relnamespace='dojo'::regnamespace AND left(c.relname,3)='xp_'
) SELECT coalesce(array_agg(item ORDER BY item COLLATE "C"),ARRAY[]::text[]) = ARRAY[
 'xp_answer.:INSERT',
 'xp_answer.code:SELECT',
 'xp_answer.opinion:SELECT',
 'xp_answer.revision:SELECT',
 'xp_answer.value:SELECT',
 'xp_event.actor:INSERT',
 'xp_event.id:SELECT',
 'xp_event.kind:INSERT',
 'xp_event.occurred_on:INSERT',
 'xp_event.occurred_on:SELECT',
 'xp_event.stop:INSERT',
 'xp_event.stop:SELECT',
 'xp_event.subject:INSERT',
 'xp_event.subject:SELECT',
 'xp_event.withdrawn_at:SELECT',
 'xp_lcs_receipt.:SELECT',
 'xp_lcs_receipt.digest:INSERT',
 'xp_lcs_receipt.request_id:INSERT',
 'xp_lcs_receipt.response:INSERT',
 'xp_lot.id:SELECT',
 'xp_lot.lot_key:INSERT',
 'xp_lot.lot_key:SELECT',
 'xp_lot.quantity:INSERT',
 'xp_lot.quantity:SELECT',
 'xp_lot.visit:INSERT',
 'xp_lot.visit:SELECT',
 'xp_opinion.event:INSERT',
 'xp_opinion.event:SELECT',
 'xp_opinion.id:SELECT',
 'xp_opinion.kind:INSERT',
 'xp_opinion.reviewer:INSERT',
 'xp_opinion.reviewer:SELECT',
 'xp_opinion.subject:INSERT',
 'xp_reviewer.id:SELECT',
 'xp_reviewer.identity_kind:SELECT',
 'xp_revision.actor:INSERT',
 'xp_revision.answer_code:INSERT',
 'xp_revision.answer_version:INSERT',
 'xp_revision.effective_on:INSERT',
 'xp_revision.effective_on:SELECT',
 'xp_revision.kind:INSERT',
 'xp_revision.opinion:INSERT',
 'xp_revision.opinion:SELECT',
 'xp_revision.revision:INSERT',
 'xp_revision.revision:SELECT',
 'xp_revision.score:INSERT',
 'xp_revision.score:SELECT',
 'xp_shop_report.:INSERT',
 'xp_shop_report.:SELECT',
 'xp_subject.id:SELECT',
 'xp_subject.id:UPDATE',
 'xp_subject.kind:SELECT',
 'xp_subject.retired_at:SELECT',
 'xp_visit.day:INSERT',
 'xp_visit.day:SELECT',
 'xp_visit.event:INSERT',
 'xp_visit.event:SELECT',
 'xp_visit.subject:INSERT',
 'xp_visit.subject:SELECT'] AND bool_and(grantee='xp_lcs_owner'::regrole AND grantor='tullyelly_admin'::regrole AND NOT is_grantable) FROM rights) IS DISTINCT FROM true
 OR NOT has_function_privilege(owner_id,'dojo.xp_lcs_save_v1(uuid,jsonb,text)','EXECUTE')
 OR EXISTS(SELECT FROM pg_proc p CROSS JOIN LATERAL aclexplode(p.proacl) a WHERE p.oid='dojo.xp_lcs_save_v1(uuid,jsonb,text)'::regprocedure AND a.grantee<>p.proowner AND (a.grantee<>owner_id OR a.is_grantable))
 THEN RAISE EXCEPTION '124 unexpected direct LCS dependency privileges'; END IF;
 IF (SELECT count(*) FROM pg_proc WHERE pronamespace IN ('xp_lcs_private'::regnamespace,'xp_lcs_api'::regnamespace))<>5
 OR EXISTS(SELECT FROM pg_proc p WHERE p.pronamespace IN ('xp_lcs_private'::regnamespace,'xp_lcs_api'::regnamespace) AND
 (p.proowner<>owner_id OR NOT p.prosecdef OR p.prolang<>(SELECT oid FROM pg_language WHERE lanname='plpgsql')
 OR p.proconfig IS DISTINCT FROM ARRAY['search_path=pg_catalog, pg_temp'] OR p.proacl IS NULL
 OR has_function_privilege(login_id,p.oid,'EXECUTE')<>(p.pronamespace='xp_lcs_api'::regnamespace)
 OR EXISTS(SELECT FROM aclexplode(p.proacl) a WHERE a.grantee<>owner_id AND (a.grantee<>login_id OR a.is_grantable))))
 THEN RAISE EXCEPTION '124 unexpected API grants, ownership or execution mode'; END IF;
 IF NOT EXISTS(SELECT FROM pg_proc WHERE oid='xp_lcs_private.authorize_v1()'::regprocedure AND encode(sha256(convert_to(prosrc,'UTF8')),'hex') IN ('41a928e6025526d01183c12c4805a9b25681658b62eda562bd7136870b0f319c','9751291179bdf94ed691d7f5700248f68094722ee8181c5b6fab21fa76f4c24f'))
 THEN RAISE EXCEPTION '124 xp_lcs_private.authorize_v1 body mismatch'; END IF;
 IF NOT EXISTS(SELECT FROM pg_proc WHERE oid='xp_lcs_api.health_v1()'::regprocedure AND encode(sha256(convert_to(prosrc,'UTF8')),'hex') IN ('838f07da357f9f0ffea06b872f28d822b985eb15892ff264d558544f7ab6a7ec','e59c6f77e4d1f5e96d4bed8f121feaa67ed1dfa947432d5596a4f592ba1fd531'))
 THEN RAISE EXCEPTION '125 health_v1 source mismatch'; END IF;
 IF NOT EXISTS(SELECT FROM pg_proc WHERE oid='xp_lcs_api.commit_check_v1(uuid,text)'::regprocedure AND encode(sha256(convert_to(prosrc,'UTF8')),'hex') IN ('c7dd4827ce46920fca4e0ad4528070c7f74aae59d8d30cfeae3199ffdb9b8b61','6b5dc4dcbb3f1f607685731032dc2f9190d9eeb3f84fcc2abbf9a39202803bc6'))
 THEN RAISE EXCEPTION '125 commit_check_v1 source mismatch'; END IF;
 IF NOT EXISTS(SELECT FROM pg_proc WHERE oid='xp_lcs_api.save_v1(uuid,jsonb,text)'::regprocedure AND encode(sha256(convert_to(prosrc,'UTF8')),'hex') IN ('80d9ff9de583c7209f38df19a8b4b278bfc496ecb066ad7eace46f2c6f8264c2','6598001520ca67f8221609743e80abad69577aec77e5deab5db9a1b5e0cb3361'))
 THEN RAISE EXCEPTION '125 save_v1 source mismatch'; END IF;
 IF NOT EXISTS(SELECT FROM pg_proc WHERE oid='xp_lcs_api.read_v1(uuid,jsonb)'::regprocedure AND encode(sha256(convert_to(prosrc,'UTF8')),'hex') IN ('ea00a821ec1b02e3387b2a0fb38c9c7ce4a207bb23ce963bc1fe997e9cf85324','114c88d0ae89799465e8ae1a69a4c394501e48bcf93ea52ced4f6b94c51d0deb'))
 THEN RAISE EXCEPTION '125 read_v1 source mismatch'; END IF;
 IF EXISTS(SELECT FROM xp_lcs_private.save_audit)
 OR NOT EXISTS(SELECT FROM pg_class WHERE oid='xp_lcs_private.save_audit'::regclass AND relowner=current_user::regrole AND NOT relrowsecurity AND relkind='r')
 OR (SELECT count(*) FROM pg_constraint WHERE conrelid='xp_lcs_private.save_audit'::regclass AND convalidated AND contype IN ('p','u','c','f'))<>5
 OR EXISTS(SELECT FROM pg_trigger WHERE tgrelid='xp_lcs_private.save_audit'::regclass AND NOT tgisinternal)
 OR NOT has_table_privilege(owner_id,'xp_lcs_private.save_audit','SELECT')
 OR EXISTS(SELECT FROM pg_class c CROSS JOIN LATERAL aclexplode(c.relacl) a WHERE c.oid='xp_lcs_private.save_audit'::regclass
 AND a.grantee<>c.relowner AND (a.grantee<>owner_id OR a.privilege_type<>'SELECT' OR a.is_grantable))
 OR (SELECT array_agg(t.attname::text||':'||a.privilege_type ORDER BY t.attname::text COLLATE "C")
 FROM pg_attribute t CROSS JOIN LATERAL aclexplode(t.attacl) a
 WHERE t.attrelid IN ('xp_lcs_private.save_audit'::regclass,'xp_lcs_private.control'::regclass)
 AND a.grantee=owner_id AND NOT a.is_grantable AND a.grantor=current_user::regrole)
 IS DISTINCT FROM ARRAY['fingerprint:INSERT','request_id:INSERT','singleton:UPDATE','visit:INSERT']
 OR EXISTS(SELECT FROM pg_attribute t CROSS JOIN LATERAL aclexplode(t.attacl) a
 WHERE t.attrelid IN ('xp_lcs_private.save_audit'::regclass,'xp_lcs_private.control'::regclass)
 AND (a.grantee<>owner_id OR a.is_grantable OR a.grantor<>current_user::regrole))
 THEN RAISE EXCEPTION '125 unexpected audit data, constraints or access'; END IF;
END $verify$;
DO $login_boundary$
DECLARE runtime oid;
BEGIN
 SELECT login::regrole INTO STRICT runtime FROM xp_lcs_private.control;
 IF EXISTS(SELECT FROM pg_stat_activity WHERE usesysid=runtime)
 OR EXISTS(SELECT FROM pg_db_role_setting WHERE setrole=runtime)
 OR EXISTS(SELECT FROM pg_auth_members WHERE member=runtime OR roleid=runtime AND member<>current_user::regrole)
 OR EXISTS(SELECT FROM pg_shdepend d WHERE refclassid='pg_authid'::regclass AND refobjid=runtime
 AND dbid IN (0,(SELECT oid FROM pg_database WHERE datname=current_database()))
 AND NOT (deptype='a' AND objsubid=0 AND
 ((classid='pg_namespace'::regclass AND objid='xp_lcs_api'::regnamespace)
 OR (classid='pg_proc'::regclass AND objid IN
 ('xp_lcs_api.health_v1()'::regprocedure,'xp_lcs_api.read_v1(uuid,jsonb)'::regprocedure,
 'xp_lcs_api.save_v1(uuid,jsonb,text)'::regprocedure,'xp_lcs_api.commit_check_v1(uuid,text)'::regprocedure)))))
 OR EXISTS(SELECT FROM pg_proc WHERE pronamespace IN ('xp_lcs_api'::regnamespace,'xp_lcs_private'::regnamespace)
 AND (provolatile<>'v' OR proparallel<>'u' OR proleakproof OR prokind<>'f'))
 OR EXISTS(SELECT FROM pg_roles WHERE oid='xp_lcs_owner'::regrole AND rolvaliduntil IS NOT NULL)
 THEN RAISE EXCEPTION '128 active sessions, role settings, permissions or routine drift'; END IF;
END $login_boundary$;
DO $expiry$ BEGIN
 IF NOT EXISTS(SELECT FROM pg_roles r JOIN xp_lcs_private.control c ON c.login=r.rolname
 WHERE NOT c.enabled AND c.enrolled_at IS NULL AND c.expires_at IS NULL AND
 CASE WHEN current_setting('neon.branch_id')='br-crimson-fog-ae22ws22'
 THEN r.rolname='xp_lcs_runtime_dev' AND r.rolcanlogin AND isfinite(r.rolvaliduntil)
 AND r.rolvaliduntil>clock_timestamp() AND r.rolvaliduntil<=clock_timestamp()+interval '2160 hours'
 ELSE r.rolname='xp_lcs_runtime_prod' AND NOT r.rolcanlogin AND r.rolvaliduntil IS NULL END)
 THEN RAISE EXCEPTION '128 unexpected login, window or activation'; END IF;
END $expiry$;
DO $receipt$
DECLARE dev boolean:=current_setting('neon.branch_id')='br-crimson-fog-ae22ws22';
BEGIN
 IF (SELECT count(*) FROM dojo.audit_log WHERE action='lcs.credential.bootstrap.v1'
 OR request_id='WU-1662:credential-bootstrap:br-crimson-fog-ae22ws22')<>(CASE WHEN dev THEN 1 ELSE 0 END)
 OR (dev AND NOT EXISTS(SELECT FROM dojo.audit_log a JOIN pg_roles r ON r.rolname='xp_lcs_runtime_dev'
 WHERE a.actor_user_id='3139edc3-2957-4804-aabc-814070eab5d2' AND a.action='lcs.credential.bootstrap.v1'
 AND a.feature_key=a.action AND a.request_id='WU-1662:credential-bootstrap:br-crimson-fog-ae22ws22'
 AND a.effect='success' AND a.meta=jsonb_build_object('branch_id','br-crimson-fog-ae22ws22','login','xp_lcs_runtime_dev',
 'credential_phase','temporary-only','final_credential_provisioned',false,'valid_until_epoch',extract(epoch FROM r.rolvaliduntil))))
 THEN RAISE EXCEPTION '129 initial audit or original login expiry mismatch'; END IF;
END $receipt$;
DO $preserve$ BEGIN
 IF current_setting('migration.lcs_existing') IS DISTINCT FROM (SELECT encode(sha256(convert_to(jsonb_build_array(
 (SELECT jsonb_agg(to_jsonb(c) ORDER BY singleton) FROM automation_private.control c),
 (SELECT jsonb_agg(to_jsonb(c) ORDER BY singleton) FROM cardattack_private.control c),
 (SELECT jsonb_agg(to_jsonb(c) ORDER BY login) FROM automation_private.client c),
 (SELECT jsonb_agg(to_jsonb(c) ORDER BY login) FROM cardattack_private.client c),
 (SELECT jsonb_agg(to_jsonb(c) ORDER BY request_id) FROM automation_private.receipt c),
 (SELECT jsonb_agg(to_jsonb(c) ORDER BY request_id) FROM cardattack_private.receipt c),
 (SELECT jsonb_agg(to_jsonb(c) ORDER BY oid) FROM pg_roles c WHERE rolname ~ '^(bricks|cardattack)_'),
 (SELECT jsonb_agg(to_jsonb(c) ORDER BY oid) FROM pg_auth_members c WHERE roleid::regrole::text ~ '^(bricks|cardattack)_')
 )::text,'UTF8')),'hex'))
 THEN RAISE EXCEPTION '129 existing operation changed during preparation'; END IF;
END $preserve$;
COMMIT;
