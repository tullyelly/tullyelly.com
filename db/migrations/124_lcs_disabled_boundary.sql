-- WU-1662. Disabled only. James runs development first. No credentials or activation.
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
 OR NOT EXISTS (SELECT FROM dojo.schema_migration WHERE filename='123_xp_listen_save_v1.sql'
   AND checksum='0748ab932164276076bf0b588e814c8adfeabbbbb372392ab807e16f556c8d3b' AND checksum_algorithm='sha256' AND status='applied' AND applied_at IS NOT NULL AND error_message IS NULL)
 OR EXISTS (SELECT FROM dojo.schema_migration WHERE filename LIKE '123#_%' ESCAPE '#' AND filename<>'123_xp_listen_save_v1.sql')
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
DO $before$
BEGIN
 IF EXISTS(SELECT FROM dojo.schema_migration WHERE filename LIKE '124%')
 OR EXISTS(SELECT FROM pg_roles WHERE left(rolname,7)='xp_lcs_')
 OR EXISTS(SELECT FROM pg_namespace WHERE nspname IN ('xp_lcs_api','xp_lcs_private'))
 OR NOT has_database_privilege(current_user,current_database(),'CREATE')
 OR NOT EXISTS(SELECT FROM pg_roles WHERE rolname=current_user AND rolcreaterole)
 OR EXISTS(SELECT FROM pg_proc p CROSS JOIN LATERAL aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a
 WHERE p.oid='dojo.xp_lcs_save_v1(uuid,jsonb,text)'::regprocedure AND a.grantee<>p.proowner)
 THEN RAISE EXCEPTION '124 collision, missing authority or unexpected invoker access'; END IF;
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
END $before$;
CREATE ROLE xp_lcs_owner NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
DO $roles$
BEGIN
 EXECUTE format('CREATE ROLE %I NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS CONNECTION LIMIT 2',
 CASE current_setting('neon.branch_id') WHEN 'br-crimson-fog-ae22ws22' THEN 'xp_lcs_runtime_dev' ELSE 'xp_lcs_runtime_prod' END);
 EXECUTE format('GRANT xp_lcs_owner TO %I WITH INHERIT TRUE, SET TRUE GRANTED BY %I',current_user,current_user);
END $roles$;
CREATE SCHEMA xp_lcs_private;
CREATE SCHEMA xp_lcs_api;
REVOKE ALL ON SCHEMA xp_lcs_private,xp_lcs_api FROM PUBLIC;
CREATE TABLE xp_lcs_private.control(
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 branch_id text NOT NULL, login name NOT NULL,
 enabled boolean NOT NULL DEFAULT false,
 expires_at timestamptz,
 CONSTRAINT lcs_pending_enrollment CHECK(NOT enabled AND expires_at IS NULL)
);
INSERT INTO xp_lcs_private.control(branch_id,login)
SELECT current_setting('neon.branch_id'),CASE current_setting('neon.branch_id') WHEN 'br-crimson-fog-ae22ws22' THEN 'xp_lcs_runtime_dev' ELSE 'xp_lcs_runtime_prod' END;
GRANT USAGE,CREATE ON SCHEMA xp_lcs_api,xp_lcs_private TO xp_lcs_owner;
GRANT SELECT ON xp_lcs_private.control TO xp_lcs_owner;
GRANT USAGE ON SCHEMA dojo TO xp_lcs_owner;
GRANT EXECUTE ON FUNCTION dojo.xp_lcs_save_v1(uuid,jsonb,text) TO xp_lcs_owner;
-- PostgreSQL requires UPDATE on one column for the existing SELECT FOR UPDATE.
GRANT SELECT(id,kind,retired_at),UPDATE(id) ON dojo.xp_subject TO xp_lcs_owner;
GRANT SELECT(id,subject,occurred_on,stop,withdrawn_at),INSERT(subject,kind,occurred_on,stop,actor) ON dojo.xp_event TO xp_lcs_owner;
GRANT SELECT(event,subject,day),INSERT(event,subject,day) ON dojo.xp_visit TO xp_lcs_owner;
GRANT SELECT,INSERT ON dojo.xp_shop_report TO xp_lcs_owner;
GRANT SELECT,INSERT(request_id,digest,response) ON dojo.xp_lcs_receipt TO xp_lcs_owner;
GRANT SELECT(id,visit,lot_key,quantity),INSERT(visit,lot_key,quantity) ON dojo.xp_lot TO xp_lcs_owner;
GRANT SELECT(id,identity_kind) ON dojo.xp_reviewer TO xp_lcs_owner;
GRANT SELECT(id,event,reviewer),INSERT(subject,kind,event,reviewer) ON dojo.xp_opinion TO xp_lcs_owner;
GRANT SELECT(opinion,revision,effective_on,score),INSERT(opinion,kind,revision,effective_on,actor,score,answer_code,answer_version) ON dojo.xp_revision TO xp_lcs_owner;
GRANT SELECT(opinion,revision,code,value),INSERT ON dojo.xp_answer TO xp_lcs_owner;
CREATE FUNCTION xp_lcs_private.authorize_v1() RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $body$
BEGIN
 IF current_database()<>'tullyelly_db' OR session_user<>'xp_lcs_runtime_dev'
 OR current_setting('neon.branch_id',true) IS DISTINCT FROM 'br-crimson-fog-ae22ws22'
 OR NOT EXISTS(SELECT FROM xp_lcs_private.control WHERE singleton AND enabled AND branch_id=current_setting('neon.branch_id',true)
 AND login=session_user AND expires_at>clock_timestamp())
 THEN RAISE EXCEPTION 'LCS_DISABLED' USING ERRCODE='42501'; END IF;
END;
$body$;
ALTER FUNCTION xp_lcs_private.authorize_v1() OWNER TO xp_lcs_owner;
REVOKE ALL ON FUNCTION xp_lcs_private.authorize_v1() FROM PUBLIC;
CREATE FUNCTION xp_lcs_api.save_v1(p_id uuid,p jsonb,p_hash text) RETURNS jsonb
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
 result:=dojo.xp_lcs_save_v1(p_id,p,p_hash);
 PERFORM xp_lcs_private.authorize_v1();
 RETURN result;
END;
$body$;
ALTER FUNCTION xp_lcs_api.save_v1(uuid,jsonb,text) OWNER TO xp_lcs_owner;
REVOKE ALL ON FUNCTION xp_lcs_api.save_v1(uuid,jsonb,text) FROM PUBLIC;
CREATE FUNCTION xp_lcs_api.read_v1(p_id uuid,p jsonb) RETURNS TABLE(receipt jsonb,verified boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $body$
BEGIN
 PERFORM xp_lcs_private.authorize_v1();
 RETURN QUERY SELECT r.response, r.caller=session_user AND r.digest=sha256(convert_to(p::text,'UTF8')) AND EXISTS(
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
ALTER FUNCTION xp_lcs_api.read_v1(uuid,jsonb) OWNER TO xp_lcs_owner;
REVOKE ALL ON FUNCTION xp_lcs_api.read_v1(uuid,jsonb) FROM PUBLIC;
REVOKE CREATE ON SCHEMA xp_lcs_api,xp_lcs_private FROM xp_lcs_owner;
DO $delegate$
DECLARE runtime name;
BEGIN
 SELECT login INTO STRICT runtime FROM xp_lcs_private.control;
 EXECUTE format('GRANT USAGE ON SCHEMA xp_lcs_api TO %I',runtime);
 EXECUTE format('GRANT EXECUTE ON FUNCTION xp_lcs_api.save_v1(uuid,jsonb,text),xp_lcs_api.read_v1(uuid,jsonb) TO %I',runtime);
 EXECUTE format('REVOKE xp_lcs_owner FROM %I GRANTED BY %I',current_user,current_user);
END $delegate$;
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
 THEN RAISE EXCEPTION '124 existing operation changed during preparation'; END IF;
END $preserve$;
COMMIT;
