-- WU-1662. Disabled LCS audit and commit checks. No login, enrollment or activation.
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
 OR NOT EXISTS (SELECT FROM dojo.schema_migration WHERE filename='124_lcs_disabled_boundary.sql'
   AND checksum='d0325d08e6e73c62cf01af29dbbf6c7bc6936ed620fc459bc0a3e70fbe726492' AND checksum_algorithm='sha256' AND status='applied' AND applied_at IS NOT NULL AND error_message IS NULL)
 OR EXISTS (SELECT FROM dojo.schema_migration WHERE filename LIKE '124#_%' ESCAPE '#' AND filename<>'124_lcs_disabled_boundary.sql')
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
 ('application',98,'544a5fde5d0370eb83e8a90fba12da26f913fed68a1ee8626ea3cb69af8c45f9'))
 THEN RAISE EXCEPTION '124 native, default or application policy drift'; END IF;
END $boundary$;
DO $verify$
DECLARE runtime name:=CASE current_setting('neon.branch_id') WHEN 'br-crimson-fog-ae22ws22' THEN 'xp_lcs_runtime_dev' ELSE 'xp_lcs_runtime_prod' END;
 owner_id oid:='xp_lcs_owner'::regrole;
 login_id oid:=runtime::regrole;
BEGIN
 IF (SELECT count(*) FROM pg_roles WHERE left(rolname,7)='xp_lcs_')<>2
 OR EXISTS(SELECT FROM pg_roles WHERE oid IN(owner_id,login_id) AND
 (rolcanlogin OR rolsuper OR rolcreatedb OR rolcreaterole OR rolinherit OR rolreplication OR rolbypassrls OR rolconfig IS NOT NULL OR (oid=login_id AND rolconnlimit<>2)))
 OR EXISTS(SELECT FROM pg_auth_members WHERE member IN(owner_id,login_id) OR
 (roleid IN(owner_id,login_id) AND (member<>current_user::regrole OR grantor<>'cloud_admin'::regrole OR NOT admin_option OR inherit_option OR set_option)))
 OR (SELECT count(*) FROM pg_auth_members WHERE roleid IN(owner_id,login_id))<>2
 THEN RAISE EXCEPTION '124 unexpected role capabilities or delegation'; END IF;
 IF NOT EXISTS(SELECT FROM xp_lcs_private.control WHERE singleton AND branch_id=current_setting('neon.branch_id') AND login=runtime AND NOT enabled AND expires_at IS NULL)
 OR NOT EXISTS(SELECT FROM pg_constraint WHERE conrelid='xp_lcs_private.control'::regclass AND conname='lcs_pending_enrollment' AND convalidated)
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
 IF (SELECT count(*) FROM pg_proc WHERE pronamespace IN ('xp_lcs_private'::regnamespace,'xp_lcs_api'::regnamespace))<>3
 OR EXISTS(SELECT FROM pg_proc p WHERE p.pronamespace IN ('xp_lcs_private'::regnamespace,'xp_lcs_api'::regnamespace) AND
 (p.proowner<>owner_id OR NOT p.prosecdef OR p.prolang<>(SELECT oid FROM pg_language WHERE lanname='plpgsql')
 OR p.proconfig IS DISTINCT FROM ARRAY['search_path=pg_catalog, pg_temp'] OR p.proacl IS NULL
 OR has_function_privilege(login_id,p.oid,'EXECUTE')<>(p.pronamespace='xp_lcs_api'::regnamespace)
 OR EXISTS(SELECT FROM aclexplode(p.proacl) a WHERE a.grantee<>owner_id AND (a.grantee<>login_id OR a.is_grantable))))
 THEN RAISE EXCEPTION '124 unexpected API grants, ownership or execution mode'; END IF;
 IF NOT EXISTS(SELECT FROM pg_proc WHERE oid='xp_lcs_private.authorize_v1()'::regprocedure AND encode(sha256(convert_to(prosrc,'UTF8')),'hex') IN ('c6245693171e5a32fe0462504d76ba6798c42bd78a407bd2b7bcc51dd62b1087','ee4a6ede9c8e87f3a00e3bc267b04ab0d6059cf5a3b8466c40528d7ea0a0d59b'))
 THEN RAISE EXCEPTION '124 xp_lcs_private.authorize_v1 body mismatch'; END IF;
 IF NOT EXISTS(SELECT FROM pg_proc WHERE oid='xp_lcs_api.save_v1(uuid,jsonb,text)'::regprocedure AND encode(sha256(convert_to(prosrc,'UTF8')),'hex') IN ('d177045fc6453142bfd25c9dba27ce593c1bd6bff95d7e58d8efc91826334415','c9b5c6e8e66089dbe3937397371aa92ccf340395260d5a3c9e83b5d75dbdc21b'))
 THEN RAISE EXCEPTION '124 xp_lcs_api.save_v1 body mismatch'; END IF;
 IF NOT EXISTS(SELECT FROM pg_proc WHERE oid='xp_lcs_api.read_v1(uuid,jsonb)'::regprocedure AND encode(sha256(convert_to(prosrc,'UTF8')),'hex') IN ('b255067b448de61cafd6300e3a87d7fdcc9bfedb813d68ce8eb802d9d6d8946a','d2eb59f0f618f75f5a510ee9ab35e44f33054bc87c54020a3a92ed7ac952e501'))
 THEN RAISE EXCEPTION '124 xp_lcs_api.read_v1 body mismatch'; END IF;
END $verify$;
DO $prepare$ BEGIN
 IF EXISTS(SELECT FROM dojo.schema_migration WHERE filename LIKE '125%')
 OR to_regclass('xp_lcs_private.save_audit') IS NOT NULL
 OR NOT EXISTS(SELECT FROM pg_auth_members WHERE roleid='xp_lcs_owner'::regrole AND member=current_user::regrole AND admin_option)
 THEN RAISE EXCEPTION '125 occupied or missing owner delegation'; END IF;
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

 EXECUTE format('GRANT xp_lcs_owner TO %I WITH INHERIT TRUE, SET TRUE GRANTED BY %I',current_user,current_user);
END $prepare$;
CREATE TABLE xp_lcs_private.save_audit (
 request_id uuid PRIMARY KEY REFERENCES dojo.xp_lcs_receipt(request_id),
 visit uuid NOT NULL UNIQUE REFERENCES dojo.xp_visit(event),
 fingerprint text NOT NULL CHECK(fingerprint ~ '^[0-9a-f]{64}$'),
 caller name NOT NULL DEFAULT session_user,
 recorded_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
REVOKE ALL ON xp_lcs_private.save_audit FROM PUBLIC;
GRANT SELECT, INSERT(request_id,visit,fingerprint) ON xp_lcs_private.save_audit TO xp_lcs_owner;
-- A row lock needs UPDATE on one column. The routine never changes control state.
GRANT UPDATE(singleton) ON xp_lcs_private.control TO xp_lcs_owner;
GRANT CREATE ON SCHEMA xp_lcs_api TO xp_lcs_owner;
CREATE FUNCTION xp_lcs_api.health_v1() RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $body$
DECLARE ctl xp_lcs_private.control%ROWTYPE;
BEGIN
 SELECT * INTO STRICT ctl FROM xp_lcs_private.control WHERE singleton;
 IF current_database()<>'tullyelly_db' OR session_user<>ctl.login OR
 ctl.branch_id IS DISTINCT FROM current_setting('neon.branch_id',true)
 THEN RAISE EXCEPTION 'LCS_WRONG_TARGET' USING ERRCODE='42501'; END IF;
 RETURN jsonb_build_object('operation','card.lcs.save.v1','branch',ctl.branch_id,'database',current_database(),
 'login',session_user,'enabled',coalesce(ctl.enabled AND ctl.expires_at>clock_timestamp()
 AND ctl.branch_id='br-crimson-fog-ae22ws22' AND session_user='xp_lcs_runtime_dev',false),'expiresAt',ctl.expires_at);
END;
$body$;
ALTER FUNCTION xp_lcs_api.health_v1() OWNER TO xp_lcs_owner;
REVOKE ALL ON FUNCTION xp_lcs_api.health_v1() FROM PUBLIC;
CREATE FUNCTION xp_lcs_api.commit_check_v1(p_id uuid,p_hash text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $body$
BEGIN
 PERFORM xp_lcs_private.authorize_v1();
 PERFORM 1 FROM xp_lcs_private.control WHERE singleton AND enabled AND login=session_user
 AND branch_id=current_setting('neon.branch_id',true) AND expires_at>clock_timestamp() FOR SHARE;
 IF NOT FOUND OR NOT EXISTS(
 SELECT FROM xp_lcs_private.save_audit a JOIN dojo.xp_lcs_receipt r USING(request_id)
 WHERE a.request_id=p_id AND a.caller=session_user AND r.caller=session_user
 AND a.fingerprint=p_hash AND r.response->>'fingerprint'=p_hash AND r.response->>'id'=a.visit::text)
 THEN RAISE EXCEPTION 'LCS_COMMIT_DENIED' USING ERRCODE='42501'; END IF;
 PERFORM xp_lcs_private.authorize_v1();
 RETURN true;
END;
$body$;
ALTER FUNCTION xp_lcs_api.commit_check_v1(uuid,text) OWNER TO xp_lcs_owner;
REVOKE ALL ON FUNCTION xp_lcs_api.commit_check_v1(uuid,text) FROM PUBLIC;
CREATE OR REPLACE FUNCTION xp_lcs_api.save_v1(p_id uuid,p jsonb,p_hash text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $body$
DECLARE result jsonb;
BEGIN
 PERFORM xp_lcs_private.authorize_v1();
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
 -- Serialize with 114 before distinguishing a retry from a new request.
 PERFORM pg_advisory_xact_lock(hashtextextended('xp_lcs_save_v1:'||p_id,0));
 IF EXISTS(SELECT FROM dojo.xp_lcs_receipt WHERE request_id=p_id) THEN
  PERFORM xp_lcs_api.commit_check_v1(p_id,p_hash);
  RETURN dojo.xp_lcs_save_v1(p_id,p,p_hash);
 END IF;
 result:=dojo.xp_lcs_save_v1(p_id,p,p_hash);
 INSERT INTO xp_lcs_private.save_audit(request_id,visit,fingerprint)
 VALUES(p_id,(result->>'id')::uuid,p_hash);
 PERFORM xp_lcs_api.commit_check_v1(p_id,p_hash);
 PERFORM xp_lcs_private.authorize_v1();
 RETURN result;
END;
$body$;
CREATE OR REPLACE FUNCTION xp_lcs_api.read_v1(p_id uuid,p jsonb) RETURNS TABLE(receipt jsonb,verified boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $body$
BEGIN
 PERFORM xp_lcs_private.authorize_v1();
 RETURN QUERY SELECT r.response, r.caller=session_user AND EXISTS(
 SELECT FROM xp_lcs_private.save_audit a WHERE a.request_id=p_id AND a.caller=session_user
 AND a.fingerprint=r.response->>'fingerprint' AND a.visit::text=r.response->>'id')
 AND r.digest=sha256(convert_to(p::text,'UTF8')) AND EXISTS(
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
 ) FROM (SELECT p_id AS request_id) q LEFT JOIN dojo.xp_lcs_receipt r USING(request_id);
END;
$body$;
REVOKE CREATE ON SCHEMA xp_lcs_api FROM xp_lcs_owner;
DO $delegate$
DECLARE runtime name;
BEGIN
 SELECT login INTO STRICT runtime FROM xp_lcs_private.control;
 EXECUTE format('GRANT EXECUTE ON FUNCTION xp_lcs_api.health_v1(),xp_lcs_api.commit_check_v1(uuid,text) TO %I',runtime);
 EXECUTE format('REVOKE xp_lcs_owner FROM %I GRANTED BY %I',current_user,current_user);
END $delegate$;
SET LOCAL search_path=pg_catalog,pg_temp;
SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='30s';
SET LOCAL transaction_timeout='60s';
SELECT pg_advisory_xact_lock(hashtextextended('cipher:schema-migrations',0));
DO $target$
BEGIN
 IF current_database()<>'tullyelly_db' OR current_user<>'tullyelly_admin'
 OR coalesce(current_setting('neon.branch_id',true),'') NOT IN ('br-crimson-fog-ae22ws22','br-withered-snow-aea0yck6')
 OR NOT EXISTS (SELECT FROM dojo.schema_migration WHERE filename='124_lcs_disabled_boundary.sql'
   AND checksum='d0325d08e6e73c62cf01af29dbbf6c7bc6936ed620fc459bc0a3e70fbe726492' AND checksum_algorithm='sha256' AND status='applied' AND applied_at IS NOT NULL AND error_message IS NULL)
 OR EXISTS (SELECT FROM dojo.schema_migration WHERE filename LIKE '124#_%' ESCAPE '#' AND filename<>'124_lcs_disabled_boundary.sql')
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
 ('application',98,'544a5fde5d0370eb83e8a90fba12da26f913fed68a1ee8626ea3cb69af8c45f9'))
 THEN RAISE EXCEPTION '124 native, default or application policy drift'; END IF;
END $boundary$;
DO $verify$
DECLARE runtime name:=CASE current_setting('neon.branch_id') WHEN 'br-crimson-fog-ae22ws22' THEN 'xp_lcs_runtime_dev' ELSE 'xp_lcs_runtime_prod' END;
 owner_id oid:='xp_lcs_owner'::regrole;
 login_id oid:=runtime::regrole;
BEGIN
 IF (SELECT count(*) FROM pg_roles WHERE left(rolname,7)='xp_lcs_')<>2
 OR EXISTS(SELECT FROM pg_roles WHERE oid IN(owner_id,login_id) AND
 (rolcanlogin OR rolsuper OR rolcreatedb OR rolcreaterole OR rolinherit OR rolreplication OR rolbypassrls OR rolconfig IS NOT NULL OR (oid=login_id AND rolconnlimit<>2)))
 OR EXISTS(SELECT FROM pg_auth_members WHERE member IN(owner_id,login_id) OR
 (roleid IN(owner_id,login_id) AND (member<>current_user::regrole OR grantor<>'cloud_admin'::regrole OR NOT admin_option OR inherit_option OR set_option)))
 OR (SELECT count(*) FROM pg_auth_members WHERE roleid IN(owner_id,login_id))<>2
 THEN RAISE EXCEPTION '124 unexpected role capabilities or delegation'; END IF;
 IF NOT EXISTS(SELECT FROM xp_lcs_private.control WHERE singleton AND branch_id=current_setting('neon.branch_id') AND login=runtime AND NOT enabled AND expires_at IS NULL)
 OR NOT EXISTS(SELECT FROM pg_constraint WHERE conrelid='xp_lcs_private.control'::regclass AND conname='lcs_pending_enrollment' AND convalidated)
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
 IF NOT EXISTS(SELECT FROM pg_proc WHERE oid='xp_lcs_private.authorize_v1()'::regprocedure AND encode(sha256(convert_to(prosrc,'UTF8')),'hex') IN ('c6245693171e5a32fe0462504d76ba6798c42bd78a407bd2b7bcc51dd62b1087','ee4a6ede9c8e87f3a00e3bc267b04ab0d6059cf5a3b8466c40528d7ea0a0d59b'))
 THEN RAISE EXCEPTION '124 xp_lcs_private.authorize_v1 body mismatch'; END IF;
 IF NOT EXISTS(SELECT FROM pg_proc WHERE oid='xp_lcs_api.health_v1()'::regprocedure AND encode(sha256(convert_to(prosrc,'UTF8')),'hex') IN ('c29c8bc6b61adfeb26ec6c7f83426233e7c99f95e64756b183b7306109a8b8f5','e17fc7d0b888532b0cc97982f96ed3b8e569fa4d1657e9004da3c00bad5e6d41'))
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
 THEN RAISE EXCEPTION '125 existing operation changed during preparation'; END IF;
END $preserve$;
COMMIT;
