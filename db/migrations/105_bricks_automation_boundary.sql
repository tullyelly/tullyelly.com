-- WU-1409. James executes canonical first, then its generated ledger file.
-- Disabled installation only; never provisions passwords or authorizes a real log.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '120s';
SELECT pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('cipher:schema-migrations',0));
DO $guard$
BEGIN
 IF pg_catalog.current_database() <> 'tullyelly_db' OR
    (pg_catalog.current_setting('neon.branch_id',true) IS NULL OR pg_catalog.current_setting('neon.branch_id',true) NOT IN ('br-crimson-fog-ae22ws22','br-withered-snow-aea0yck6')) THEN
  RAISE EXCEPTION '105: wrong or missing target';
 END IF;
 IF NOT has_table_privilege(current_user,'dojo.bricks_header','SELECT WITH GRANT OPTION') OR
    NOT has_table_privilege(current_user,'dojo.bricks_day','UPDATE WITH GRANT OPTION') OR
    NOT has_table_privilege(current_user,'dojo.audit_log','INSERT WITH GRANT OPTION') THEN
  RAISE EXCEPTION '105: use the existing table-owning operator connection; insufficient grant authority';
 END IF;
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_namespace WHERE nspname IN ('automation_api','automation_private')) OR
    EXISTS(SELECT 1 FROM pg_catalog.pg_roles WHERE rolname IN ('bricks_runtime_dev','bricks_runtime_prod','bricks_routine_owner')) OR
    EXISTS(SELECT 1 FROM dojo.schema_migration WHERE filename LIKE '105%') THEN
  RAISE EXCEPTION '105: existing installation/history; inspect read-only, never replay';
 END IF;
 IF (SELECT count(*) FROM pg_catalog.pg_trigger WHERE tgrelid IN ('dojo.bricks_header'::regclass,'dojo.bricks_day'::regclass) AND NOT tgisinternal AND tgenabled='O' AND tgfoid='dojo.audit_stamp_generic()'::regprocedure)<>2 OR (SELECT count(*) FROM pg_catalog.pg_trigger WHERE tgrelid IN ('dojo.bricks_header'::regclass,'dojo.bricks_day'::regclass) AND NOT tgisinternal)<>2 THEN RAISE EXCEPTION '105: unexpected triggers'; END IF;
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_class WHERE oid IN ('dojo.bricks_header'::regclass,'dojo.bricks_day'::regclass) AND (relrowsecurity OR relforcerowsecurity)) THEN
  RAISE EXCEPTION '105: unexpected RLS; review before installation';
 END IF;
END $guard$;
CREATE ROLE bricks_routine_owner NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
DO $role$
BEGIN
 IF pg_catalog.current_setting('neon.branch_id',true)='br-crimson-fog-ae22ws22' THEN
  CREATE ROLE bricks_runtime_dev NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS CONNECTION LIMIT 2;
 ELSE
  CREATE ROLE bricks_runtime_prod NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS CONNECTION LIMIT 2;
 END IF;
END $role$;
CREATE SCHEMA automation_api;
CREATE SCHEMA automation_private;
REVOKE ALL ON SCHEMA automation_api, automation_private FROM PUBLIC;
CREATE TABLE automation_private.control (
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 protocol integer NOT NULL DEFAULT 1 CHECK(protocol=1),
 project_id text NOT NULL,
 branch_id text NOT NULL,
 read_enabled boolean NOT NULL DEFAULT false,
 write_enabled boolean NOT NULL DEFAULT false,
 revision bigint NOT NULL DEFAULT 1
);
INSERT INTO automation_private.control(singleton,project_id,branch_id)
VALUES(true,'rough-bush-94516855',pg_catalog.current_setting('neon.branch_id',true));
CREATE TABLE automation_private.client (
 login name PRIMARY KEY,
 actor_id uuid NOT NULL REFERENCES auth.users(id),
 enabled boolean NOT NULL DEFAULT false,
 can_read boolean NOT NULL DEFAULT false,
 can_write boolean NOT NULL DEFAULT false,
 expires_at timestamptz NOT NULL,
 revision bigint NOT NULL DEFAULT 1
);
INSERT INTO automation_private.client(login,actor_id,expires_at)
SELECT CASE WHEN pg_catalog.current_setting('neon.branch_id',true)='br-crimson-fog-ae22ws22' THEN 'bricks_runtime_dev' ELSE 'bricks_runtime_prod' END,
       id, pg_catalog.now()
FROM auth.users WHERE id='3139edc3-2957-4804-aabc-814070eab5d2'::uuid AND lower(email)='giannis@tullyelly.com';
DO $actor$ BEGIN
 IF (SELECT count(*) FROM automation_private.client)<>1 THEN RAISE EXCEPTION '105: trusted owner enrollment missing'; END IF;
END $actor$;
CREATE TABLE automation_private.receipt (
 request_id uuid PRIMARY KEY,
 operation text NOT NULL CHECK(operation='bricks.save.v1'),
 actor_id uuid NOT NULL,
 fingerprint text NOT NULL CHECK(length(fingerprint)=64),
 result jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT pg_catalog.clock_timestamp()
);
-- Only this function owner receives domain privileges. It owns no domain table.
GRANT USAGE ON SCHEMA dojo,auth,automation_api,automation_private TO bricks_routine_owner;
GRANT SELECT ON dojo.bricks_header,dojo.bricks_day TO bricks_routine_owner;
GRANT INSERT(subset,lego_id,set_name,tag,piece_count,review_score) ON dojo.bricks_header TO bricks_routine_owner;
GRANT INSERT(bricks_header_id,build_date,bags) ON dojo.bricks_day TO bricks_routine_owner;
-- SELECT FOR UPDATE requires UPDATE permission; lock only the named columns.
GRANT UPDATE(lego_id) ON dojo.bricks_header TO bricks_routine_owner;
GRANT UPDATE(bags) ON dojo.bricks_day TO bricks_routine_owner;
GRANT USAGE ON SEQUENCE dojo.bricks_header_id_seq,dojo.bricks_day_id_seq TO bricks_routine_owner;
GRANT SELECT(id,email) ON auth.users TO bricks_routine_owner;
GRANT SELECT ON automation_private.control,automation_private.client,automation_private.receipt TO bricks_routine_owner;
GRANT INSERT ON automation_private.receipt TO bricks_routine_owner;
GRANT INSERT(action,actor_user_id,feature_key,effect,request_id,meta) ON dojo.audit_log TO bricks_routine_owner;
GRANT USAGE ON SEQUENCE dojo.audit_log_id_seq TO bricks_routine_owner;
-- Snapshot old effective database rights. Preserve them while removing PUBLIC
-- CONNECT/TEMP from application-owned databases. Managed databases are not changed
-- without grant authority; readiness below reports them and activation stays blocked.
CREATE TEMP TABLE old_database_permissions ON COMMIT DROP AS
 SELECT r.oid AS role_id,d.oid AS database_id,
 pg_catalog.has_database_privilege(r.oid,d.oid,'CONNECT') AS connect,
 pg_catalog.has_database_privilege(r.oid,d.oid,'TEMP') AS temp
 FROM pg_catalog.pg_roles r CROSS JOIN pg_catalog.pg_database d
 WHERE r.rolname NOT IN ('bricks_runtime_dev','bricks_runtime_prod','bricks_routine_owner');
DO $public_database$
DECLARE d record; r record;
BEGIN
 FOR d IN SELECT * FROM pg_catalog.pg_database WHERE datallowconn LOOP
  IF pg_catalog.has_database_privilege(current_user,d.oid,'CONNECT WITH GRANT OPTION') AND
     pg_catalog.has_database_privilege(current_user,d.oid,'TEMP WITH GRANT OPTION') THEN
   FOR r IN SELECT * FROM old_database_permissions WHERE database_id=d.oid LOOP
    IF r.connect THEN EXECUTE format('GRANT CONNECT ON DATABASE %I TO %I',d.datname,pg_catalog.pg_get_userbyid(r.role_id)); END IF;
    IF r.temp THEN EXECUTE format('GRANT TEMP ON DATABASE %I TO %I',d.datname,pg_catalog.pg_get_userbyid(r.role_id)); END IF;
   END LOOP;
   EXECUTE format('REVOKE CONNECT,TEMP ON DATABASE %I FROM PUBLIC',d.datname);
  END IF;
 END LOOP;
 IF EXISTS(SELECT 1 FROM old_database_permissions p WHERE
  p.connect IS DISTINCT FROM pg_catalog.has_database_privilege(p.role_id,p.database_id,'CONNECT') OR
  p.temp IS DISTINCT FROM pg_catalog.has_database_privilege(p.role_id,p.database_id,'TEMP')) THEN
  RAISE EXCEPTION '105: existing effective database access changed';
 END IF;
END $public_database$;
DO $connect$ DECLARE r name;
BEGIN
 r:=CASE WHEN pg_catalog.current_setting('neon.branch_id',true)='br-crimson-fog-ae22ws22' THEN 'bricks_runtime_dev' ELSE 'bricks_runtime_prod' END;
 EXECUTE format('GRANT CONNECT ON DATABASE tullyelly_db TO %I',r);
 EXECUTE format('GRANT USAGE ON SCHEMA automation_api TO %I',r);
END $connect$;
-- All runtime checks evaluate effective privileges, not just explicit ACL entries.
-- CASE guards relation-type-specific calls; WHERE/AND evaluation order is undefined.
CREATE FUNCTION automation_private.issues_v1(p_login name) RETURNS text[]
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $issues$
DECLARE issues text[]:='{}'; v_runtime_role record;
BEGIN
 SELECT * INTO v_runtime_role FROM pg_catalog.pg_roles WHERE rolname=p_login;
 IF NOT FOUND OR v_runtime_role.rolsuper OR v_runtime_role.rolinherit OR v_runtime_role.rolcreatedb OR v_runtime_role.rolcreaterole OR v_runtime_role.rolreplication OR v_runtime_role.rolbypassrls OR v_runtime_role.rolconnlimit<1 OR v_runtime_role.rolconnlimit>2 OR (v_runtime_role.rolvaliduntil IS NOT NULL AND v_runtime_role.rolvaliduntil<=clock_timestamp()) THEN issues:=array_append(issues,'ROLE_FLAGS'); END IF;
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace CROSS JOIN LATERAL aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a WHERE n.nspname IN ('automation_api','automation_private') AND a.grantee=0) THEN issues:=array_append(issues,'PUBLIC_EXECUTE'); END IF;
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='automation_api' AND has_function_privilege(p_login,p.oid,'EXECUTE WITH GRANT OPTION')) THEN issues:=array_append(issues,'GRANT_OPTION'); END IF;
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname NOT LIKE 'pg_%' AND n.nspname<>'information_schema' AND CASE WHEN c.relkind IN ('r','p','v','m','f') THEN
   (has_table_privilege('bricks_routine_owner',c.oid,'DELETE,TRUNCATE,TRIGGER,REFERENCES,MAINTAIN') OR
    (n.nspname NOT IN ('automation_private','dojo','auth') AND has_any_column_privilege('bricks_routine_owner',c.oid,'SELECT,INSERT,UPDATE')) OR
    (n.nspname='dojo' AND c.relname NOT IN ('bricks_header','bricks_day','audit_log') AND has_any_column_privilege('bricks_routine_owner',c.oid,'SELECT,INSERT,UPDATE')) OR
    (n.nspname='auth' AND c.relname<>'users' AND has_any_column_privilege('bricks_routine_owner',c.oid,'SELECT,INSERT,UPDATE'))) ELSE false END) THEN issues:=array_append(issues,'DEFINER_TABLE_DRIFT'); END IF;
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_auth_members m JOIN pg_catalog.pg_roles x ON x.oid=m.member WHERE x.rolname=p_login) THEN issues:=array_append(issues,'ROLE_MEMBERSHIP'); END IF;
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_database d WHERE d.datallowconn AND
  ((d.datname<>current_database() AND has_database_privilege(p_login,d.oid,'CONNECT')) OR has_database_privilege(p_login,d.oid,'TEMP') OR has_database_privilege(p_login,d.oid,'CREATE'))) THEN issues:=array_append(issues,'DATABASE_ACCESS'); END IF;
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_namespace n WHERE n.nspname NOT LIKE 'pg_%' AND n.nspname<>'information_schema' AND
  (has_schema_privilege(p_login,n.oid,'CREATE') OR (n.nspname NOT IN ('public','automation_api') AND has_schema_privilege(p_login,n.oid,'USAGE')))) THEN issues:=array_append(issues,'SCHEMA_ACCESS'); END IF;
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname NOT LIKE 'pg_%' AND n.nspname<>'information_schema' AND CASE WHEN c.relkind IN ('r','p','v','m','f') THEN
  (has_table_privilege(p_login,c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER,MAINTAIN') OR has_any_column_privilege(p_login,c.oid,'SELECT,INSERT,UPDATE,REFERENCES')) ELSE false END) THEN issues:=array_append(issues,'DIRECT_TABLE_ACCESS'); END IF;
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_class c WHERE CASE WHEN c.relkind='S' THEN has_sequence_privilege(p_login,c.oid,'USAGE,SELECT,UPDATE') ELSE false END) THEN issues:=array_append(issues,'DIRECT_SEQUENCE_ACCESS'); END IF;
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace WHERE has_schema_privilege(p_login,n.oid,'USAGE') AND has_function_privilege(p_login,p.oid,'EXECUTE') AND
  ((n.nspname NOT IN ('pg_catalog','information_schema') AND NOT(n.nspname='automation_api' AND (p.proname IN ('health_v1','bricks_read_v1','bricks_save_v1','commit_check_v1') OR (p.proname='development_verify_v1' AND p_login='bricks_runtime_dev')))) OR
   (n.nspname='pg_catalog' AND p.proname IN ('lo_create','lo_creat','lo_from_bytea','lo_put','lo_unlink','lo_import','lo_export','pg_notify','pg_logical_emit_message')))) THEN issues:=array_append(issues,'OTHER_CALLABLE_ROUTINES'); END IF;
 IF (SELECT count(*) FROM pg_catalog.pg_trigger WHERE tgrelid IN ('dojo.bricks_header'::regclass,'dojo.bricks_day'::regclass) AND NOT tgisinternal AND tgenabled='O' AND tgfoid='dojo.audit_stamp_generic()'::regprocedure)<>2 OR (SELECT count(*) FROM pg_catalog.pg_trigger WHERE tgrelid IN ('dojo.bricks_header'::regclass,'dojo.bricks_day'::regclass) AND NOT tgisinternal)<>2 THEN issues:=array_append(issues,'TRIGGER_DRIFT'); END IF;
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_class WHERE oid IN ('dojo.bricks_header'::regclass,'dojo.bricks_day'::regclass) AND (relrowsecurity OR relforcerowsecurity)) THEN issues:=array_append(issues,'RLS_CHANGED'); END IF;
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_roles WHERE rolname='bricks_routine_owner' AND (rolcanlogin OR rolsuper OR rolinherit OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls)) OR EXISTS(SELECT 1 FROM pg_catalog.pg_auth_members m JOIN pg_catalog.pg_roles definer_role ON definer_role.oid=m.member WHERE definer_role.rolname='bricks_routine_owner') THEN issues:=array_append(issues,'DEFINER_DRIFT'); END IF;
 RETURN issues;
END $issues$;
CREATE FUNCTION automation_private.authorize_v1(p_write boolean) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $authorize$
DECLARE c automation_private.client; ctl automation_private.control; actor uuid;
BEGIN
 IF p_write THEN
  SELECT * INTO ctl FROM automation_private.control WHERE singleton FOR SHARE;
  SELECT * INTO c FROM automation_private.client WHERE login=session_user FOR SHARE;
 ELSE
  SELECT * INTO ctl FROM automation_private.control WHERE singleton;
  SELECT * INTO c FROM automation_private.client WHERE login=session_user;
 END IF;
 IF ctl.branch_id IS DISTINCT FROM current_setting('neon.branch_id',true) OR ctl.project_id<>'rough-bush-94516855' OR current_database()<>'tullyelly_db' OR
    session_user<>(CASE WHEN ctl.branch_id='br-crimson-fog-ae22ws22' THEN 'bricks_runtime_dev' ELSE 'bricks_runtime_prod' END) THEN RAISE EXCEPTION 'WRONG_TARGET'; END IF;
 IF c.login IS NULL OR NOT c.enabled OR c.expires_at<=clock_timestamp() OR NOT ctl.read_enabled OR NOT c.can_read OR
   (p_write AND (NOT ctl.write_enabled OR NOT c.can_write)) THEN RAISE EXCEPTION 'NOT_AUTHORIZED'; END IF;
 SELECT id INTO actor FROM auth.users WHERE id=c.actor_id AND lower(email)='giannis@tullyelly.com';
 IF actor IS NULL THEN RAISE EXCEPTION 'OWNER_REVOKED'; END IF;
 IF cardinality(automation_private.issues_v1(session_user))<>0 THEN RAISE EXCEPTION 'PRIVILEGE_DRIFT'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_roles WHERE rolname=session_user AND rolcanlogin AND (rolvaliduntil IS NULL OR rolvaliduntil>clock_timestamp())) THEN RAISE EXCEPTION 'LOGIN_REVOKED'; END IF;
 RETURN actor;
END $authorize$;
CREATE FUNCTION automation_api.health_v1() RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $health$
DECLARE c automation_private.client; ctl automation_private.control;
BEGIN
 SELECT * INTO ctl FROM automation_private.control WHERE singleton;
 SELECT * INTO c FROM automation_private.client WHERE login=session_user;
 RETURN jsonb_build_object('version',1,'database',current_database(),'branch',current_setting('neon.branch_id',true),'project',ctl.project_id,'login',session_user,
  'actor',c.actor_id,'clientEnabled',coalesce(c.enabled,false),'expiresAt',c.expires_at,'readEnabled',ctl.read_enabled AND coalesce(c.can_read,false),
  'writeEnabled',ctl.write_enabled AND coalesce(c.can_write,false),'revision',ctl.revision,'clientRevision',c.revision,'issues',automation_private.issues_v1(session_user));
END $health$;
CREATE FUNCTION automation_api.commit_check_v1() RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $commit_check$
BEGIN
 PERFORM automation_private.authorize_v1(true);
 RETURN jsonb_build_object('ok',true);
END $commit_check$;
CREATE FUNCTION automation_api.bricks_read_v1(p_lego text,p_date date,p_request uuid DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $read$
DECLARE actor uuid; h dojo.bricks_header; d dojo.bricks_day; rec jsonb;
BEGIN
 actor:=automation_private.authorize_v1(false);
 IF p_lego !~ '^[0-9]{4,7}$' OR p_date IS NULL THEN RAISE EXCEPTION 'INVALID_INPUT'; END IF;
 SELECT * INTO h FROM dojo.bricks_header WHERE subset='lego' AND lego_id=p_lego;
 SELECT * INTO d FROM dojo.bricks_day WHERE bricks_header_id=h.id AND build_date=p_date;
 SELECT result INTO rec FROM automation_private.receipt WHERE request_id=p_request AND actor_id=actor AND operation='bricks.save.v1';
 RETURN jsonb_build_object('header',CASE WHEN h.id IS NULL THEN NULL ELSE jsonb_build_object('id',h.id::text,'lego_id',h.lego_id,'set_name',h.set_name,'tag',h.tag,'piece_count',h.piece_count,'review_score',h.review_score::text) END,
  'day',CASE WHEN d.id IS NULL THEN NULL ELSE jsonb_build_object('id',d.id::text,'build_date',to_char(d.build_date,'YYYY-MM-DD'),'bags',d.bags) END,'receipt',rec);
END $read$;
CREATE FUNCTION automation_api.bricks_save_v1(p_request uuid,p_input jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $save$
DECLARE actor uuid; fp text; saved automation_private.receipt; h dojo.bricks_header; d dojo.bricks_day;
 lego text; day date; bags text; score numeric; status text; outcome text:='reused'; created boolean:=false; result jsonb; old_bags text; code text;
BEGIN
 -- Authorization and input errors are recorded outside the inner savepoint.
 BEGIN
  actor:=automation_private.authorize_v1(true);
  IF p_request IS NULL OR jsonb_typeof(p_input)<>'object' OR EXISTS(SELECT 1 FROM jsonb_object_keys(p_input) k WHERE k NOT IN ('legoId','buildDate','bags','status','setName','tag','pieceCount','reviewScore','replace')) THEN RAISE EXCEPTION 'INVALID_INPUT'; END IF;
  lego:=p_input->>'legoId'; bags:=p_input->>'bags'; status:=p_input->>'status';
  IF lego IS NULL OR lego !~ '^[0-9]{4,7}$' OR jsonb_typeof(p_input->'legoId')<>'string' OR
     bags IS NULL OR length(btrim(bags)) NOT BETWEEN 1 AND 500 OR bags~'[[:cntrl:]]' OR jsonb_typeof(p_input->'bags')<>'string' OR
     status IS NULL OR status NOT IN ('finished','in-progress') OR
     (p_input->>'buildDate') IS NULL OR (p_input->>'buildDate') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' THEN RAISE EXCEPTION 'INVALID_INPUT'; END IF;
  day:=(p_input->>'buildDate')::date;
  IF p_input ? 'reviewScore' THEN
   IF jsonb_typeof(p_input->'reviewScore')<>'number' THEN RAISE EXCEPTION 'INVALID_INPUT'; END IF;
   score:=(p_input->>'reviewScore')::numeric;
   IF score<1 OR score>10 OR score<>round(score,2) THEN RAISE EXCEPTION 'INVALID_INPUT'; END IF;
  END IF;
  IF p_input ? 'pieceCount' AND (jsonb_typeof(p_input->'pieceCount')<>'number' OR (p_input->>'pieceCount')::numeric NOT BETWEEN 0 AND 1000000 OR (p_input->>'pieceCount')::numeric<>trunc((p_input->>'pieceCount')::numeric)) THEN RAISE EXCEPTION 'INVALID_INPUT'; END IF;
  IF EXISTS(SELECT 1 FROM jsonb_each(p_input) e WHERE e.key IN ('setName','tag') AND (jsonb_typeof(e.value)<>'string' OR length(btrim(e.value#>>'{}')) NOT BETWEEN 1 AND 500 OR (e.value#>>'{}')~'[[:cntrl:]]')) THEN RAISE EXCEPTION 'INVALID_INPUT'; END IF;
  IF p_input ? 'replace' AND (jsonb_typeof(p_input->'replace')<>'object' OR (SELECT count(*) FROM jsonb_object_keys(p_input->'replace'))<>1 OR NOT ((p_input->'replace') ? 'expectedBags') OR jsonb_typeof(p_input->'replace'->'expectedBags')<>'string' OR length(p_input->'replace'->>'expectedBags') NOT BETWEEN 1 AND 500) THEN RAISE EXCEPTION 'INVALID_INPUT'; END IF;
  fp:=encode(sha256(convert_to(p_input::text,'UTF8')),'hex');
  PERFORM pg_advisory_xact_lock(hashtextextended('automation:request:'||p_request::text,0));
  SELECT * INTO saved FROM automation_private.receipt WHERE request_id=p_request;
  IF FOUND THEN
   IF saved.actor_id<>actor OR saved.operation<>'bricks.save.v1' OR saved.fingerprint<>fp THEN RAISE EXCEPTION 'REQUEST_ID_CONFLICT'; END IF;
   RETURN saved.result;
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('bricks:lego:'||lego,0));
  SELECT * INTO h FROM dojo.bricks_header WHERE subset='lego' AND lego_id=lego FOR UPDATE OF bricks_header;
  IF h.id IS NULL THEN
   IF score IS NULL OR NOT p_input ? 'setName' THEN RAISE EXCEPTION 'NEW_SET_REQUIRES_NAME_AND_SCORE'; END IF;
   INSERT INTO dojo.bricks_header(subset,lego_id,set_name,tag,piece_count,review_score)
   VALUES('lego',lego,p_input->>'setName',p_input->>'tag',(p_input->>'pieceCount')::integer,score)
   ON CONFLICT(subset,lego_id) DO NOTHING RETURNING * INTO h;
   created:=h.id IS NOT NULL;
   IF h.id IS NULL THEN
    SELECT * INTO h FROM dojo.bricks_header WHERE subset='lego' AND lego_id=lego FOR UPDATE;
    IF h.review_score<>score THEN RAISE EXCEPTION 'CONCURRENT_HEADER_CONFLICT'; END IF;
   END IF;
  END IF;
  IF (p_input ? 'setName' AND h.set_name<>p_input->>'setName') OR (p_input ? 'tag' AND h.tag IS DISTINCT FROM p_input->>'tag') OR
     (p_input ? 'pieceCount' AND h.piece_count IS DISTINCT FROM (p_input->>'pieceCount')::integer) THEN RAISE EXCEPTION 'CURATED_METADATA_CONFLICT'; END IF;
  SELECT * INTO d FROM dojo.bricks_day WHERE bricks_header_id=h.id AND build_date=day FOR UPDATE;
  IF d.id IS NULL THEN
   INSERT INTO dojo.bricks_day(bricks_header_id,build_date,bags) VALUES(h.id,day,bags)
   ON CONFLICT(bricks_header_id,build_date) DO NOTHING RETURNING * INTO d;
   IF d.id IS NOT NULL THEN outcome:='created'; ELSE
    SELECT * INTO d FROM dojo.bricks_day WHERE bricks_header_id=h.id AND build_date=day FOR UPDATE;
   END IF;
  END IF;
  old_bags:=d.bags;
  IF d.bags<>bags THEN
   IF (p_input->'replace'->>'expectedBags') IS DISTINCT FROM d.bags THEN RAISE EXCEPTION 'CONFIRM_DAILY_TOTAL'; END IF;
   UPDATE dojo.bricks_day SET bags=bricks_save_v1.bags WHERE id=d.id AND dojo.bricks_day.bags=old_bags RETURNING * INTO d;
   IF d.id IS NULL THEN RAISE EXCEPTION 'DAILY_VALUE_CHANGED'; END IF;
   outcome:='updated';
  END IF;
  PERFORM automation_private.authorize_v1(true);
  result:=jsonb_build_object('ok',true,'version',1,'requestId',p_request,'fingerprint',fp,'header_id',h.id::text,'day_id',d.id::text,
   'lego_id',h.lego_id,'set_name',h.set_name,'tag',h.tag,'piece_count',h.piece_count,'review_score',h.review_score::text,
   'build_date',to_char(d.build_date,'YYYY-MM-DD'),'bags',d.bags,'narrativeStatus',status,'outcome',outcome,'headerCreated',created);
  INSERT INTO automation_private.receipt(request_id,operation,actor_id,fingerprint,result) VALUES(p_request,'bricks.save.v1',actor,fp,result);
  INSERT INTO dojo.audit_log(actor_user_id,action,feature_key,request_id,effect,meta)
  VALUES(actor,'bricks.save.v1','bricks.save.v1',p_request::text,'success',jsonb_build_object('login',session_user,'outcome',outcome,'target_table','dojo.bricks_day','target_id',d.id,'header_id',h.id,'previousBags',CASE WHEN outcome='updated' THEN old_bags END,'bags',d.bags));
  RETURN result;
 EXCEPTION WHEN OTHERS THEN
  code:=CASE WHEN SQLERRM IN ('WRONG_TARGET','NOT_AUTHORIZED','OWNER_REVOKED','PRIVILEGE_DRIFT','LOGIN_REVOKED','INVALID_INPUT','NEW_SET_REQUIRES_NAME_AND_SCORE','REQUEST_ID_CONFLICT','CURATED_METADATA_CONFLICT','CONCURRENT_HEADER_CONFLICT','CONFIRM_DAILY_TOTAL','DAILY_VALUE_CHANGED') THEN SQLERRM WHEN SQLSTATE LIKE '22%' THEN 'INVALID_INPUT' ELSE 'SAVE_FAILED' END;
 END;
 INSERT INTO dojo.audit_log(actor_user_id,action,feature_key,request_id,effect,meta) VALUES(actor,'bricks.save.v1','bricks.save.v1',p_request::text,'error',jsonb_build_object('login',session_user,'code',code));
 RETURN jsonb_build_object('ok',false,'error',code);
END $save$;
CREATE FUNCTION automation_api.development_verify_v1() RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $development$
DECLARE a jsonb; b jsonb; changed jsonb; conflict jsonb; before_days bigint; proof jsonb;
BEGIN
 IF current_setting('neon.branch_id',true)<>'br-crimson-fog-ae22ws22' OR session_user<>'bricks_runtime_dev' THEN RAISE EXCEPTION 'DEVELOPMENT_ONLY'; END IF;
 PERFORM automation_private.authorize_v1(true);
 PERFORM pg_advisory_xact_lock(hashtextextended('bricks:development-probe',0));
 IF EXISTS(SELECT 1 FROM dojo.bricks_header WHERE subset='lego' AND lego_id='9999901') OR
    EXISTS(SELECT 1 FROM automation_private.receipt WHERE request_id IN ('14090000-0000-4000-8000-000000000001','14090000-0000-4000-8000-000000000002','14090000-0000-4000-8000-000000000003')) THEN RAISE EXCEPTION 'DEVELOPMENT_FIXTURE_OCCUPIED'; END IF;
 SELECT count(*) INTO before_days FROM dojo.bricks_day;
 BEGIN
  a:=automation_api.bricks_save_v1('14090000-0000-4000-8000-000000000001',
    '{"legoId":"9999901","buildDate":"2000-01-01","bags":"1","status":"in-progress","setName":"Alex''s Campfire Conflict","pieceCount":31,"reviewScore":7.9}'::jsonb);
  b:=automation_api.bricks_save_v1('14090000-0000-4000-8000-000000000001',
    '{"legoId":"9999901","buildDate":"2000-01-01","bags":"1","status":"in-progress","setName":"Alex''s Campfire Conflict","pieceCount":31,"reviewScore":7.9}'::jsonb);
  IF a->>'ok'<>'true' OR a<>b OR a->>'review_score'<>'7.90' OR a->>'set_name'<>'Alex''s Campfire Conflict' THEN RAISE EXCEPTION 'PROBE_FAILED'; END IF;
  conflict:=automation_api.bricks_save_v1('14090000-0000-4000-8000-000000000002',
    '{"legoId":"9999901","buildDate":"2000-01-01","bags":"2","status":"finished"}'::jsonb);
  IF conflict->>'error'<>'CONFIRM_DAILY_TOTAL' THEN RAISE EXCEPTION 'PROBE_FAILED'; END IF;
  changed:=automation_api.bricks_save_v1('14090000-0000-4000-8000-000000000003',
    '{"legoId":"9999901","buildDate":"2000-01-01","bags":"2","status":"finished","replace":{"expectedBags":"1"}}'::jsonb);
  IF changed->>'outcome'<>'updated' OR changed->>'header_id'<>a->>'header_id' OR changed->>'day_id'<>a->>'day_id' THEN RAISE EXCEPTION 'PROBE_FAILED'; END IF;
  RAISE EXCEPTION 'PROBE_ROLLBACK';
 EXCEPTION WHEN OTHERS THEN
  IF SQLERRM<>'PROBE_ROLLBACK' THEN RAISE EXCEPTION 'DEVELOPMENT_PROBE_FAILED'; END IF;
 END;
 IF EXISTS(SELECT 1 FROM dojo.bricks_header WHERE subset='lego' AND lego_id='9999901') OR
    EXISTS(SELECT 1 FROM automation_private.receipt WHERE request_id IN ('14090000-0000-4000-8000-000000000001','14090000-0000-4000-8000-000000000002','14090000-0000-4000-8000-000000000003')) OR (SELECT count(*) FROM dojo.bricks_day)<>before_days THEN RAISE EXCEPTION 'DEVELOPMENT_ROLLBACK_FAILED'; END IF;
 proof:=jsonb_build_object('ok',true,'fixtureRolledBack',true,'roundTrip',true,'sameRequestReplay',true,'conflict',true,'confirmedReplacement',true);
 INSERT INTO dojo.audit_log(actor_user_id,action,feature_key,effect,meta)
 VALUES(automation_private.authorize_v1(false),'bricks.development.verify.v1','bricks.development.verify.v1','success',proof||jsonb_build_object('login',session_user));
 RETURN proof;
END $development$;
-- Definer row locks need only a revision-column grant; the owner cannot enable itself.
GRANT UPDATE(revision) ON automation_private.control,automation_private.client TO bricks_routine_owner;
-- Grant and revoke within the same transaction; no transient PUBLIC execute.
REVOKE ALL ON ALL TABLES IN SCHEMA automation_private FROM PUBLIC;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA automation_private FROM PUBLIC;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA automation_api,automation_private FROM PUBLIC;
DO $ownership$
DECLARE f record; r name;
BEGIN
 EXECUTE format('GRANT bricks_routine_owner TO %I',current_user);
 GRANT CREATE ON SCHEMA automation_api,automation_private TO bricks_routine_owner;
 FOR f IN SELECT p.oid::regprocedure AS signature FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname IN ('automation_api','automation_private') LOOP
  EXECUTE format('ALTER FUNCTION %s OWNER TO bricks_routine_owner',f.signature);
 END LOOP;
 r:=CASE WHEN current_setting('neon.branch_id',true)='br-crimson-fog-ae22ws22' THEN 'bricks_runtime_dev' ELSE 'bricks_runtime_prod' END;
 -- Grant while the operator still has owner membership; revoke it only afterwards.
 EXECUTE format('GRANT EXECUTE ON FUNCTION automation_api.health_v1(), automation_api.bricks_read_v1(text,date,uuid), automation_api.bricks_save_v1(uuid,jsonb), automation_api.commit_check_v1() TO %I',r);
 IF r='bricks_runtime_dev' THEN GRANT EXECUTE ON FUNCTION automation_api.development_verify_v1() TO bricks_runtime_dev; END IF;
 GRANT EXECUTE ON FUNCTION automation_private.issues_v1(name) TO tullyelly_admin,neondb_owner;
 REVOKE CREATE ON SCHEMA automation_api,automation_private FROM bricks_routine_owner;
 -- Trusted migration owner retains explicit, non-inherited administration only.
 GRANT bricks_routine_owner TO neondb_owner WITH ADMIN TRUE, INHERIT FALSE, SET TRUE;
 EXECUTE format('GRANT %I TO neondb_owner WITH ADMIN TRUE, INHERIT FALSE, SET FALSE',r);
 EXECUTE format('REVOKE bricks_routine_owner FROM %I',current_user);
END $ownership$;
-- New schemas are private by default; future routine creation must revoke PUBLIC
-- execute atomically too. Do not change unrelated roles' global defaults.
DO $assertions$
DECLARE r name;
BEGIN
 r:=CASE WHEN current_setting('neon.branch_id',true)='br-crimson-fog-ae22ws22' THEN 'bricks_runtime_dev' ELSE 'bricks_runtime_prod' END;
 IF NOT has_table_privilege('bricks_routine_owner','dojo.bricks_header','SELECT') OR
    NOT has_column_privilege('bricks_routine_owner','dojo.bricks_header','lego_id','UPDATE') OR
    NOT has_column_privilege('bricks_routine_owner','dojo.bricks_day','bags','UPDATE') OR
    NOT has_function_privilege(r,'automation_api.bricks_save_v1(uuid,jsonb)','EXECUTE') OR
    NOT has_function_privilege(r,'automation_api.bricks_read_v1(text,date,uuid)','EXECUTE') THEN RAISE EXCEPTION '105: required grants missing'; END IF;
 IF EXISTS(SELECT 1 FROM automation_private.control WHERE read_enabled OR write_enabled) OR
    EXISTS(SELECT 1 FROM automation_private.client WHERE enabled OR can_read OR can_write) OR
    EXISTS(SELECT 1 FROM pg_catalog.pg_roles WHERE rolname=r AND rolcanlogin) THEN RAISE EXCEPTION '105: installation must stay disabled'; END IF;
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace CROSS JOIN LATERAL aclexplode(p.proacl) a WHERE n.nspname IN ('automation_api','automation_private') AND a.grantee=0) THEN RAISE EXCEPTION '105: PUBLIC routine privilege'; END IF;
END $assertions$;
-- Informational only: nonempty issues BLOCK credential enrollment/activation.
-- On the inspected Neon targets, managed database PUBLIC grants and mutating
-- pg_catalog routines require provider-owned ACL hardening before this can clear.
SELECT automation_private.issues_v1(CASE WHEN current_setting('neon.branch_id',true)='br-crimson-fog-ae22ws22' THEN 'bricks_runtime_dev'::name ELSE 'bricks_runtime_prod'::name END) AS activation_blockers;
COMMIT;
