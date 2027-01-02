-- WU-1662 grouped development pilot. James only. Both operations remain disabled.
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
 OR NOT EXISTS (SELECT FROM dojo.schema_migration WHERE filename='129_lcs_dev_bootstrap.sql'
   AND checksum='38c2e4ef04e75fb8b8829224b2aa4da345397a32f5ac159ff93e84f878889661' AND checksum_algorithm='sha256' AND status='applied' AND applied_at IS NOT NULL AND error_message IS NULL)
 OR EXISTS (SELECT FROM dojo.schema_migration WHERE filename LIKE '129#_%' ESCAPE '#' AND filename<>'129_lcs_dev_bootstrap.sql')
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
DO $new$ BEGIN
 IF EXISTS(SELECT FROM dojo.schema_migration WHERE filename LIKE '130%')
 OR EXISTS(SELECT FROM pg_roles WHERE left(rolname,12)='experiences_')
 OR EXISTS(SELECT FROM pg_namespace WHERE nspname IN ('experiences_api','experiences_private'))
 OR EXISTS(SELECT FROM dojo.audit_log WHERE action='experiences.credential.bootstrap.v1' OR request_id='WU-1662:experiences:dev:130')
 OR EXISTS(SELECT FROM dojo.xp_postal_receipt)
 OR NOT EXISTS(SELECT FROM pg_roles WHERE rolname=current_user AND rolcreaterole)
 OR NOT EXISTS(SELECT FROM dojo.schema_migration WHERE filename='120_xp_postal_save_v1.sql' AND status='applied' AND checksum='4fe8fc4c1e2e8c75b7b23bf956d7093ad0bfe2cf5d23d3416649029b32839881')
 THEN RAISE EXCEPTION '130 occupied, operator, bootstrap or postal history conflict'; END IF;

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

END $new$;
-- Initial disabled group. No production credential. No automatic activation.
CREATE ROLE experiences_lcs_owner NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
CREATE ROLE experiences_postal_owner NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
GRANT experiences_lcs_owner,experiences_postal_owner TO tullyelly_admin WITH INHERIT TRUE, SET TRUE GRANTED BY tullyelly_admin;
CREATE SCHEMA experiences_private;
CREATE SCHEMA experiences_api;
REVOKE ALL ON SCHEMA experiences_private,experiences_api FROM PUBLIC;
CREATE TABLE experiences_private.enrollment(
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 branch_id text NOT NULL, login name UNIQUE NOT NULL,
 actor uuid NOT NULL REFERENCES auth.users(id),
 issued_at timestamptz, expires_at timestamptz, enabled boolean NOT NULL DEFAULT false,
 CHECK((issued_at IS NULL AND expires_at IS NULL AND NOT enabled) OR
 (issued_at IS NOT NULL AND expires_at IS NOT NULL AND isfinite(issued_at) AND isfinite(expires_at)
 AND expires_at>issued_at AND expires_at-issued_at<=interval '2160 hours')),
 CHECK(NOT enabled OR (branch_id='br-crimson-fog-ae22ws22' AND login='experiences_runtime_dev'))
);
CREATE TABLE experiences_private.operation(
 operation text PRIMARY KEY CHECK(operation IN ('card.lcs.save.v1','experience.postal.save.v1')),
 enabled boolean NOT NULL DEFAULT false, approval uuid UNIQUE, approved_at timestamptz,
 CHECK((enabled AND approval IS NOT NULL AND approved_at IS NOT NULL) OR
 (NOT enabled AND approval IS NULL AND approved_at IS NULL))
);
INSERT INTO experiences_private.operation(operation) VALUES('card.lcs.save.v1'),('experience.postal.save.v1');
CREATE TABLE experiences_private.audit(
 operation text REFERENCES experiences_private.operation, request_id uuid NOT NULL, event uuid NOT NULL REFERENCES dojo.xp_event,
 fingerprint text NOT NULL CHECK(fingerprint ~ '^[a-f0-9]{64}$'), approval uuid NOT NULL,
 actor uuid NOT NULL DEFAULT '3139edc3-2957-4804-aabc-814070eab5d2',
 caller name NOT NULL DEFAULT session_user, recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(operation,request_id)
);
REVOKE ALL ON ALL TABLES IN SCHEMA experiences_private FROM PUBLIC;
DO $identity$
DECLARE issued timestamptz:=clock_timestamp(); deadline timestamptz:=issued+interval '2160 hours';
BEGIN
 IF current_setting('neon.branch_id')='br-crimson-fog-ae22ws22' THEN
  IF current_setting('password_encryption')<>'scram-sha-256' THEN RAISE EXCEPTION 'SCRAM required'; END IF;
  BEGIN
   EXECUTE format('CREATE ROLE experiences_runtime_dev LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS CONNECTION LIMIT 2 VALID UNTIL %L PASSWORD %L',
   deadline,replace(gen_random_uuid()::text||gen_random_uuid()::text,'-',''));
  EXCEPTION WHEN OTHERS THEN
   RAISE EXCEPTION '130 disposable group initialization failed. Reconcile role and permissions.';
  END;
  INSERT INTO experiences_private.enrollment(branch_id,login,actor,issued_at,expires_at)
  VALUES(current_setting('neon.branch_id'),'experiences_runtime_dev','3139edc3-2957-4804-aabc-814070eab5d2',issued,deadline);
  INSERT INTO dojo.audit_log(actor_user_id,action,feature_key,request_id,effect,meta)
  VALUES('3139edc3-2957-4804-aabc-814070eab5d2','experiences.credential.bootstrap.v1','experiences.credential.bootstrap.v1',
   'WU-1662:experiences:dev:130','success',jsonb_build_object('credential_phase','temporary-only','enabled',false));
 ELSE
  CREATE ROLE experiences_runtime_prod NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS CONNECTION LIMIT 2;
  INSERT INTO experiences_private.enrollment(branch_id,login,actor)
  VALUES(current_setting('neon.branch_id'),'experiences_runtime_prod','3139edc3-2957-4804-aabc-814070eab5d2');
 END IF;
END $identity$;
-- A new approval or rotation cannot revive a pooled login from the prior window.
CREATE FUNCTION experiences_private.drain_v1() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,pg_temp AS $body$
BEGIN
 IF NEW.enabled AND (current_setting('neon.branch_id',true) IS DISTINCT FROM 'br-crimson-fog-ae22ws22'
 OR OLD.enabled OR EXISTS(SELECT FROM pg_stat_activity WHERE usename='experiences_runtime_dev'))
 THEN RAISE EXCEPTION 'Stop, drain and obtain a new approval before enabling'; END IF;
 RETURN NEW;
END;
$body$;
REVOKE ALL ON FUNCTION experiences_private.drain_v1() FROM PUBLIC;
CREATE TRIGGER drain_group BEFORE UPDATE ON experiences_private.enrollment FOR EACH ROW EXECUTE FUNCTION experiences_private.drain_v1();
CREATE TRIGGER drain_operation BEFORE UPDATE ON experiences_private.operation FOR EACH ROW EXECUTE FUNCTION experiences_private.drain_v1();
GRANT USAGE,CREATE ON SCHEMA experiences_api TO experiences_lcs_owner,experiences_postal_owner;
GRANT USAGE ON SCHEMA experiences_private,dojo TO experiences_lcs_owner,experiences_postal_owner;
GRANT SELECT,UPDATE(singleton) ON experiences_private.enrollment TO experiences_lcs_owner,experiences_postal_owner;
GRANT SELECT,UPDATE(operation) ON experiences_private.operation TO experiences_lcs_owner,experiences_postal_owner;
GRANT SELECT,INSERT(operation,request_id,event,fingerprint,approval) ON experiences_private.audit TO experiences_lcs_owner,experiences_postal_owner;
CREATE FUNCTION experiences_private.guard_v1(op text,writing boolean) RETURNS uuid
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,pg_temp AS $body$
DECLARE token uuid;
BEGIN
 IF current_database()<>'tullyelly_db' OR session_user<>'experiences_runtime_dev'
 OR current_setting('neon.branch_id',true) IS DISTINCT FROM 'br-crimson-fog-ae22ws22'
 OR current_setting('transaction_isolation')<>'read committed'
 OR (current_user,op) NOT IN (('experiences_lcs_owner','card.lcs.save.v1'),('experiences_postal_owner','experience.postal.save.v1'))
 THEN RAISE EXCEPTION 'WRONG_TARGET' USING ERRCODE='42501'; END IF;
 IF writing THEN
  PERFORM 1 FROM experiences_private.enrollment WHERE singleton FOR SHARE;
  PERFORM 1 FROM experiences_private.operation WHERE operation=op FOR SHARE;
 END IF;
 SELECT o.approval INTO token FROM experiences_private.enrollment g
 JOIN pg_roles r ON r.rolname=g.login CROSS JOIN experiences_private.operation o
 WHERE g.singleton AND g.branch_id=current_setting('neon.branch_id') AND g.login=session_user
 AND g.actor='3139edc3-2957-4804-aabc-814070eab5d2' AND g.enabled
 AND g.issued_at<=clock_timestamp() AND g.expires_at>clock_timestamp()
 AND r.rolcanlogin AND r.rolvaliduntil=g.expires_at AND NOT (r.rolsuper OR r.rolinherit OR r.rolcreaterole OR r.rolcreatedb OR r.rolreplication OR r.rolbypassrls)
 AND NOT EXISTS(SELECT FROM pg_auth_members WHERE member=r.oid)
 AND EXISTS (SELECT FROM pg_stat_activity s WHERE s.pid=pg_backend_pid() AND s.backend_start>=o.approved_at)
 AND o.operation=op AND o.enabled AND o.approved_at BETWEEN g.issued_at AND transaction_timestamp();
 IF token IS NULL THEN RAISE EXCEPTION 'OPERATION_DISABLED' USING ERRCODE='42501'; END IF;
 RETURN token;
END;
$body$;
REVOKE ALL ON FUNCTION experiences_private.guard_v1(text,boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION experiences_private.guard_v1(text,boolean) TO experiences_lcs_owner,experiences_postal_owner;

GRANT EXECUTE ON FUNCTION dojo.xp_lcs_save_v1(uuid,jsonb,text) TO experiences_lcs_owner;
-- PostgreSQL requires UPDATE on one column for the existing SELECT FOR UPDATE.
GRANT SELECT(id,kind,retired_at),UPDATE(id) ON dojo.xp_subject TO experiences_lcs_owner;
GRANT SELECT(id,subject,occurred_on,stop,withdrawn_at),INSERT(subject,kind,occurred_on,stop,actor) ON dojo.xp_event TO experiences_lcs_owner;
GRANT SELECT(event,subject,day),INSERT(event,subject,day) ON dojo.xp_visit TO experiences_lcs_owner;
GRANT SELECT,INSERT ON dojo.xp_shop_report TO experiences_lcs_owner;
GRANT SELECT,INSERT(request_id,digest,response) ON dojo.xp_lcs_receipt TO experiences_lcs_owner;
GRANT SELECT(id,visit,lot_key,quantity),INSERT(visit,lot_key,quantity) ON dojo.xp_lot TO experiences_lcs_owner;
GRANT SELECT(id,identity_kind) ON dojo.xp_reviewer TO experiences_lcs_owner;
GRANT SELECT(id,event,reviewer),INSERT(subject,kind,event,reviewer) ON dojo.xp_opinion TO experiences_lcs_owner;
GRANT SELECT(opinion,revision,effective_on,score),INSERT(opinion,kind,revision,effective_on,actor,score,answer_code,answer_version) ON dojo.xp_revision TO experiences_lcs_owner;
GRANT SELECT(opinion,revision,code,value),INSERT ON dojo.xp_answer TO experiences_lcs_owner;
CREATE FUNCTION experiences_api.lcs_ready_v1() RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $body$
BEGIN RETURN experiences_private.guard_v1('card.lcs.save.v1',false); END;
$body$;
ALTER FUNCTION experiences_api.lcs_ready_v1() OWNER TO experiences_lcs_owner;
REVOKE ALL ON FUNCTION experiences_api.lcs_ready_v1() FROM PUBLIC;
CREATE FUNCTION experiences_api.lcs_commit_v1(p_id uuid,p_hash text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $body$
BEGIN
 PERFORM experiences_private.guard_v1('card.lcs.save.v1',true);
 IF NOT EXISTS(SELECT FROM experiences_private.audit a JOIN dojo.xp_lcs_receipt r USING(request_id)
 WHERE a.operation='card.lcs.save.v1' AND a.request_id=p_id AND a.caller=session_user AND r.caller=session_user
 AND a.fingerprint=p_hash AND r.response->>'fingerprint'=p_hash AND r.response->>'id'=a.event::text)
 THEN RAISE EXCEPTION 'COMMIT_DENIED' USING ERRCODE='42501'; END IF;
 PERFORM experiences_private.guard_v1('card.lcs.save.v1',true);
 RETURN true;
END;
$body$;
ALTER FUNCTION experiences_api.lcs_commit_v1(uuid,text) OWNER TO experiences_lcs_owner;
REVOKE ALL ON FUNCTION experiences_api.lcs_commit_v1(uuid,text) FROM PUBLIC;
CREATE FUNCTION experiences_api.lcs_save_v1(p_id uuid,p jsonb,p_hash text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $body$
DECLARE result jsonb; token uuid;
BEGIN
 token:=experiences_private.guard_v1('card.lcs.save.v1',true);
 IF jsonb_typeof(p) IS DISTINCT FROM 'object' OR NOT (p ?& ARRAY['on','subject','stop','venue'])
 OR octet_length(p::text)>16384 OR p<>jsonb_strip_nulls(p)
 OR p - ARRAY['on','subject','stop','venue','notes','reference','specialties','variety','waxPrice','singlesPrice','boxPrice','seating','teamBoxes','dollarBoxes','score','recommendation','answers','acquisition'] <> '{}'::jsonb
 OR EXISTS(SELECT FROM jsonb_each(p) WHERE CASE
   WHEN key IN ('answers','acquisition') THEN jsonb_typeof(value)<>'object'
   WHEN key IN ('teamBoxes','dollarBoxes','seating') THEN jsonb_typeof(value)<>'boolean'
   WHEN key IN ('stop','score') THEN jsonb_typeof(value)<>'number'
   ELSE jsonb_typeof(value)<>'string' OR length(btrim(p->>key)) NOT BETWEEN 1 AND 500 END)
 OR p->>'on' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
 OR (p ? 'answers' AND (jsonb_typeof(p->'answers')<>'object' OR (p->'answers')-ARRAY['dig','singles','wax','set-building','experience']<>'{}'::jsonb
 OR EXISTS(SELECT FROM jsonb_each_text(p->'answers') WHERE value NOT IN ('positive','negative','neutral'))))
 OR (p ? 'acquisition' AND (jsonb_typeof(p->'acquisition')<>'object' OR (p->'acquisition')-ARRAY['key','quantity']<>'{}'::jsonb
 OR jsonb_typeof(p#>'{acquisition,key}') IS DISTINCT FROM 'string'
 OR length(btrim(p#>>'{acquisition,key}')) NOT BETWEEN 1 AND 500
 OR (p->'acquisition' ? 'quantity' AND jsonb_typeof(p#>'{acquisition,quantity}')<>'number')))
 THEN RAISE EXCEPTION 'INVALID_LCS_INPUT'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('xp_lcs_save_v1:'||p_id,0));
 IF EXISTS(SELECT FROM dojo.xp_lcs_receipt WHERE request_id=p_id) THEN
  PERFORM experiences_api.lcs_commit_v1(p_id,p_hash);
  RETURN dojo.xp_lcs_save_v1(p_id,p,p_hash);
 END IF;
 result:=dojo.xp_lcs_save_v1(p_id,p,p_hash);
 INSERT INTO experiences_private.audit(operation,request_id,event,fingerprint,approval)
 VALUES('card.lcs.save.v1',p_id,(result->>'id')::uuid,p_hash,token);
 PERFORM experiences_api.lcs_commit_v1(p_id,p_hash);
 RETURN result;
END;
$body$;
ALTER FUNCTION experiences_api.lcs_save_v1(uuid,jsonb,text) OWNER TO experiences_lcs_owner;
REVOKE ALL ON FUNCTION experiences_api.lcs_save_v1(uuid,jsonb,text) FROM PUBLIC;
CREATE FUNCTION experiences_api.lcs_read_v1(p_id uuid,p jsonb) RETURNS TABLE(receipt jsonb,verified boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $body$
BEGIN
 PERFORM experiences_private.guard_v1('card.lcs.save.v1',false);
 IF EXISTS(SELECT FROM dojo.xp_lcs_receipt r WHERE r.request_id=p_id AND
 (r.caller<>session_user OR r.digest IS DISTINCT FROM sha256(convert_to(p::text,'UTF8'))))
 THEN RAISE EXCEPTION 'REQUEST_CONFLICT'; END IF;
 RETURN QUERY SELECT r.response, EXISTS(SELECT FROM experiences_private.audit a
 WHERE a.operation='card.lcs.save.v1' AND a.request_id=p_id AND a.caller=session_user AND a.fingerprint=r.response->>'fingerprint'
 AND a.event::text=r.response->>'id') AND EXISTS(
 SELECT FROM dojo.xp_visit v JOIN dojo.xp_shop_report s USING(event) JOIN dojo.xp_event e ON e.id=v.event
 WHERE v.event=(r.response->>'id')::uuid AND v.subject=(p->>'subject')::uuid AND v.day=(p->>'on')::date
 AND e.stop=(p->>'stop')::integer AND e.withdrawn_at IS NULL AND s.venue=p->>'venue'
 AND ROW(s.recommendation,s.notes,s.reference_text,s.specialties,s.variety,s.wax_price,s.singles_price,s.box_price,s.seating,s.team_boxes,s.dollar_boxes)
 IS NOT DISTINCT FROM ROW(p->>'recommendation',p->>'notes',p->>'reference',p->>'specialties',p->>'variety',p->>'waxPrice',p->>'singlesPrice',p->>'boxPrice',(p->>'seating')::boolean,(p->>'teamBoxes')::boolean,(p->>'dollarBoxes')::boolean)
 AND CASE WHEN p ? 'acquisition' THEN EXISTS(SELECT FROM dojo.xp_lot l WHERE l.visit=v.event AND l.id=(r.response->>'lot')::bigint
 AND l.lot_key=p#>>'{acquisition,key}' AND l.quantity IS NOT DISTINCT FROM (p#>>'{acquisition,quantity}')::integer)
 ELSE r.response->>'lot' IS NULL END
 AND CASE WHEN p ? 'score' OR coalesce(p->'answers','{}'::jsonb)<>'{}'::jsonb THEN EXISTS(
 SELECT FROM dojo.xp_opinion o JOIN dojo.xp_revision rev ON rev.opinion=o.id JOIN dojo.xp_reviewer g ON g.id=o.reviewer
 WHERE o.event=v.event AND g.identity_kind='owner' AND rev.revision=1 AND rev.effective_on=v.day
 AND rev.score IS NOT DISTINCT FROM (p->>'score')::numeric
 AND (SELECT jsonb_object_agg(a.code,a.value) FROM dojo.xp_answer a WHERE a.opinion=o.id AND a.revision=1)
 IS NOT DISTINCT FROM nullif(p->'answers','{}'::jsonb))
 ELSE NOT EXISTS(SELECT FROM dojo.xp_opinion o WHERE o.event=v.event) END
 )
 FROM (SELECT p_id AS request_id) q LEFT JOIN dojo.xp_lcs_receipt r USING(request_id);
END;
$body$;
ALTER FUNCTION experiences_api.lcs_read_v1(uuid,jsonb) OWNER TO experiences_lcs_owner;
REVOKE ALL ON FUNCTION experiences_api.lcs_read_v1(uuid,jsonb) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION dojo.xp_postal_save_v1(uuid,jsonb,text) TO experiences_postal_owner;
-- PostgreSQL requires UPDATE on one column for the existing SELECT FOR UPDATE.
GRANT SELECT(id,kind,retired_at,canonical),UPDATE(id) ON dojo.xp_subject TO experiences_postal_owner;
GRANT SELECT(id,subject,occurred_on,stop,withdrawn_at),INSERT(subject,kind,occurred_on,stop,actor) ON dojo.xp_event TO experiences_postal_owner;
GRANT SELECT,INSERT(request_id,digest,response) ON dojo.xp_postal_receipt TO experiences_postal_owner;
GRANT SELECT(id,identity_kind) ON dojo.xp_reviewer TO experiences_postal_owner;
GRANT SELECT(id,event,reviewer),INSERT(subject,kind,event,reviewer) ON dojo.xp_opinion TO experiences_postal_owner;
GRANT SELECT(opinion,revision,effective_on,score,verdict),INSERT(opinion,kind,revision,effective_on,actor,score,verdict,answer_code,answer_version) ON dojo.xp_revision TO experiences_postal_owner;
GRANT SELECT(opinion,revision,code,value),INSERT ON dojo.xp_answer TO experiences_postal_owner;
GRANT SELECT(event,subject,day),INSERT(event,subject,day) ON dojo.xp_postal TO experiences_postal_owner;
GRANT SELECT(visit,trade),INSERT(visit,trade) ON dojo.xp_postal_trade TO experiences_postal_owner;
-- FOR SHARE in 120 requires UPDATE on one column. No exposed body can update a trade.
GRANT SELECT(subject,state),UPDATE(subject) ON dojo.xp_office TO experiences_postal_owner;
GRANT SELECT(subject,trade_pk),UPDATE(subject) ON dojo.xp_trade TO experiences_postal_owner;
GRANT SELECT(id,trade_id),UPDATE(id) ON dojo.tcdb_trade TO experiences_postal_owner;
CREATE FUNCTION experiences_api.postal_ready_v1() RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $body$
BEGIN RETURN experiences_private.guard_v1('experience.postal.save.v1',false); END;
$body$;
ALTER FUNCTION experiences_api.postal_ready_v1() OWNER TO experiences_postal_owner;
REVOKE ALL ON FUNCTION experiences_api.postal_ready_v1() FROM PUBLIC;
CREATE FUNCTION experiences_api.postal_commit_v1(p_id uuid,p_hash text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $body$
BEGIN
 PERFORM experiences_private.guard_v1('experience.postal.save.v1',true);
 IF NOT EXISTS(SELECT FROM experiences_private.audit a JOIN dojo.xp_postal_receipt r USING(request_id)
 WHERE a.operation='experience.postal.save.v1' AND a.request_id=p_id AND a.caller=session_user AND r.caller=session_user
 AND a.fingerprint=p_hash AND r.response->>'fingerprint'=p_hash AND r.response->>'id'=a.event::text)
 THEN RAISE EXCEPTION 'COMMIT_DENIED' USING ERRCODE='42501'; END IF;
 PERFORM experiences_private.guard_v1('experience.postal.save.v1',true);
 RETURN true;
END;
$body$;
ALTER FUNCTION experiences_api.postal_commit_v1(uuid,text) OWNER TO experiences_postal_owner;
REVOKE ALL ON FUNCTION experiences_api.postal_commit_v1(uuid,text) FROM PUBLIC;
CREATE FUNCTION experiences_api.postal_save_v1(p_id uuid,p jsonb,p_hash text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $body$
DECLARE result jsonb; token uuid;
BEGIN
 token:=experiences_private.guard_v1('experience.postal.save.v1',true);
 IF jsonb_typeof(p) IS DISTINCT FROM 'object' OR octet_length(p::text)>16384 OR p<>jsonb_strip_nulls(p)
 OR NOT (p ?& ARRAY['on','subject','stop','citySlug','state','trades'])
 OR p-ARRAY['on','subject','stop','citySlug','state','trades','score','answers','verdict']<>'{}'::jsonb
 OR EXISTS(SELECT FROM jsonb_each(p) WHERE jsonb_typeof(value)<>CASE WHEN key IN ('stop','score') THEN 'number'
 WHEN key='trades' THEN 'array' WHEN key='answers' THEN 'object' ELSE 'string' END)
 OR p->>'on' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' OR p->>'citySlug' !~ '^[a-z0-9]+(-[a-z0-9]+)*$'
 OR p->>'state' !~ '^[A-Z]{2}$' OR (p->>'score')::numeric NOT BETWEEN 1 AND 10
 OR p->>'verdict' NOT IN ('positive','neutral','negative')
 OR EXISTS(SELECT FROM jsonb_each_text(p->'answers') WHERE key NOT IN ('service','wait','convenience') OR value NOT IN ('positive','neutral','negative'))
 OR jsonb_array_length(p->'trades')>100 OR EXISTS(SELECT FROM jsonb_array_elements(p->'trades') t
 WHERE jsonb_typeof(t->'subject') IS DISTINCT FROM 'string' OR jsonb_typeof(t->'tradeId') IS DISTINCT FROM 'string'
 OR t->>'tradeId' !~ '^(pif)?[1-9][0-9]*$' OR t-ARRAY['subject','tradeId']<>'{}'::jsonb)
 THEN RAISE EXCEPTION 'INVALID_POSTAL_INPUT'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('xp_postal_save_v1:'||p_id,0));
 IF EXISTS(SELECT FROM dojo.xp_postal_receipt WHERE request_id=p_id) THEN
  PERFORM experiences_api.postal_commit_v1(p_id,p_hash);
  RETURN dojo.xp_postal_save_v1(p_id,p,p_hash);
 END IF;
 result:=dojo.xp_postal_save_v1(p_id,p,p_hash);
 INSERT INTO experiences_private.audit(operation,request_id,event,fingerprint,approval)
 VALUES('experience.postal.save.v1',p_id,(result->>'id')::uuid,p_hash,token);
 PERFORM experiences_api.postal_commit_v1(p_id,p_hash);
 RETURN result;
END;
$body$;
ALTER FUNCTION experiences_api.postal_save_v1(uuid,jsonb,text) OWNER TO experiences_postal_owner;
REVOKE ALL ON FUNCTION experiences_api.postal_save_v1(uuid,jsonb,text) FROM PUBLIC;
CREATE FUNCTION experiences_api.postal_read_v1(p_id uuid,p jsonb) RETURNS TABLE(receipt jsonb,verified boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $body$
BEGIN
 PERFORM experiences_private.guard_v1('experience.postal.save.v1',false);
 IF EXISTS(SELECT FROM dojo.xp_postal_receipt r WHERE r.request_id=p_id AND
 (r.caller<>session_user OR r.digest IS DISTINCT FROM sha256(convert_to(p::text,'UTF8'))))
 THEN RAISE EXCEPTION 'REQUEST_CONFLICT'; END IF;
 RETURN QUERY SELECT r.response, EXISTS(SELECT FROM experiences_private.audit a
 WHERE a.operation='experience.postal.save.v1' AND a.request_id=p_id AND a.caller=session_user AND a.fingerprint=r.response->>'fingerprint'
 AND a.event::text=r.response->>'id') AND EXISTS(
 SELECT FROM dojo.xp_postal v JOIN dojo.xp_event e ON e.id=v.event
 JOIN dojo.xp_office o ON o.subject=v.subject JOIN dojo.xp_subject s ON s.id=v.subject
 WHERE v.event=(r.response->>'id')::uuid AND v.subject=(p->>'subject')::uuid
 AND v.day=(p->>'on')::date AND e.stop=(p->>'stop')::integer AND e.withdrawn_at IS NULL
 AND s.canonical=p->>'citySlug' AND o.state=p->>'state'
 AND (SELECT count(*) FROM dojo.xp_postal_trade WHERE visit=v.event)=jsonb_array_length(p->'trades')
 AND NOT EXISTS(SELECT FROM jsonb_array_elements(p->'trades') ref WHERE NOT EXISTS(
 SELECT FROM dojo.xp_postal_trade a JOIN dojo.xp_trade x ON x.subject=a.trade
 JOIN dojo.tcdb_trade t ON t.id=x.trade_pk
 WHERE a.visit=v.event AND a.trade=(ref->>'subject')::uuid AND t.trade_id=ref->>'tradeId'))
  AND CASE WHEN p ? 'score' OR p ? 'verdict' OR coalesce(p->'answers','{}')<>'{}' THEN EXISTS(
 SELECT FROM dojo.xp_opinion o JOIN dojo.xp_revision rev ON rev.opinion=o.id JOIN dojo.xp_reviewer g ON g.id=o.reviewer
 WHERE o.event=v.event AND g.identity_kind='owner' AND rev.revision=1 AND rev.effective_on=v.day
 AND rev.score IS NOT DISTINCT FROM (p->>'score')::numeric AND rev.verdict IS NOT DISTINCT FROM p->>'verdict'
 AND (SELECT jsonb_object_agg(a.code,a.value) FROM dojo.xp_answer a WHERE a.opinion=o.id AND a.revision=1)
 IS NOT DISTINCT FROM nullif(p->'answers','{}'::jsonb))
 ELSE NOT EXISTS(SELECT FROM dojo.xp_opinion o WHERE o.event=v.event) END )
 FROM (SELECT p_id AS request_id) q LEFT JOIN dojo.xp_postal_receipt r USING(request_id);
END;
$body$;
ALTER FUNCTION experiences_api.postal_read_v1(uuid,jsonb) OWNER TO experiences_postal_owner;
REVOKE ALL ON FUNCTION experiences_api.postal_read_v1(uuid,jsonb) FROM PUBLIC;

REVOKE CREATE ON SCHEMA experiences_api FROM experiences_lcs_owner,experiences_postal_owner;
DO $expose$
DECLARE runtime name;
BEGIN
 SELECT login INTO STRICT runtime FROM experiences_private.enrollment;
 EXECUTE format('GRANT USAGE ON SCHEMA experiences_api TO %I',runtime);
 EXECUTE format('GRANT EXECUTE ON FUNCTION experiences_api.lcs_ready_v1(),experiences_api.lcs_read_v1(uuid,jsonb),experiences_api.lcs_commit_v1(uuid,text),experiences_api.lcs_save_v1(uuid,jsonb,text),experiences_api.postal_ready_v1(),experiences_api.postal_read_v1(uuid,jsonb),experiences_api.postal_commit_v1(uuid,text),experiences_api.postal_save_v1(uuid,jsonb,text) TO %I',runtime);
END $expose$;
REVOKE experiences_lcs_owner,experiences_postal_owner FROM tullyelly_admin GRANTED BY tullyelly_admin;
SET LOCAL search_path=pg_catalog,pg_temp;
SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='30s';
SET LOCAL transaction_timeout='60s';
SELECT pg_advisory_xact_lock(hashtextextended('cipher:schema-migrations',0));
DO $target$
BEGIN
 IF current_database()<>'tullyelly_db' OR current_user<>'tullyelly_admin'
 OR coalesce(current_setting('neon.branch_id',true),'') NOT IN ('br-crimson-fog-ae22ws22','br-withered-snow-aea0yck6')
 OR NOT EXISTS (SELECT FROM dojo.schema_migration WHERE filename='129_lcs_dev_bootstrap.sql'
   AND checksum='38c2e4ef04e75fb8b8829224b2aa4da345397a32f5ac159ff93e84f878889661' AND checksum_algorithm='sha256' AND status='applied' AND applied_at IS NOT NULL AND error_message IS NULL)
 OR EXISTS (SELECT FROM dojo.schema_migration WHERE filename LIKE '129#_%' ESCAPE '#' AND filename<>'129_lcs_dev_bootstrap.sql')
 THEN RAISE EXCEPTION 'Wrong target, owner or predecessor'; END IF;
END $target$;
DO $pilot$
DECLARE dev boolean:=current_setting('neon.branch_id')='br-crimson-fog-ae22ws22';
BEGIN
 IF NOT EXISTS(SELECT FROM experiences_private.enrollment e JOIN pg_roles r ON r.rolname=e.login
 WHERE e.branch_id=current_setting('neon.branch_id') AND NOT e.enabled AND e.actor='3139edc3-2957-4804-aabc-814070eab5d2'
 AND ((dev AND e.login='experiences_runtime_dev' AND e.expires_at=r.rolvaliduntil AND e.expires_at-e.issued_at=interval '2160 hours')
 OR (NOT dev AND e.login='experiences_runtime_prod' AND e.expires_at IS NULL AND r.rolvaliduntil IS NULL)))
 OR (SELECT count(*) FROM experiences_private.operation WHERE NOT enabled AND approval IS NULL AND approved_at IS NULL)<>2
 OR EXISTS(SELECT FROM experiences_private.audit) OR EXISTS(SELECT FROM dojo.xp_lcs_receipt) OR EXISTS(SELECT FROM dojo.xp_postal_receipt)
 OR EXISTS(SELECT FROM xp_lcs_private.control WHERE enabled OR expires_at IS NOT NULL)
 OR (SELECT count(*) FROM dojo.audit_log WHERE action='experiences.credential.bootstrap.v1' AND request_id='WU-1662:experiences:dev:130'
 AND effect='success' AND meta=jsonb_build_object('credential_phase','temporary-only','enabled',false))<>(CASE WHEN dev THEN 1 ELSE 0 END)
 THEN RAISE EXCEPTION '130 unexpected enrollment, audit or operation state'; END IF;
 IF (WITH roles AS (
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
 FROM expected e FULL JOIN actual a USING(signature)) AS verified FROM roles) IS DISTINCT FROM true THEN RAISE EXCEPTION '130 unexpected catalog, grants, memberships or function bodies'; END IF;
END $pilot$;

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
 WHEN 'br-crimson-fog-ae22ws22' THEN 'eeffb9718da047031267d2d8eb2a90a80026dd26d5d64283597a1098f889d8d2'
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
 WHEN 'br-crimson-fog-ae22ws22' THEN 'eeffb9718da047031267d2d8eb2a90a80026dd26d5d64283597a1098f889d8d2'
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
 THEN RAISE EXCEPTION '130 existing operation changed during preparation'; END IF;
END $preserve$;
COMMIT;
