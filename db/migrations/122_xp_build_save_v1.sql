-- WU-1659. Owner only. No runtime role, activation or grants.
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
 OR NOT EXISTS (SELECT FROM dojo.schema_migration WHERE filename='121_xp_play_save_v1.sql'
   AND checksum='d90f0dfbe697ac805faea89ca4fbc737735a4785189ab9382fe9539c002035fa' AND checksum_algorithm='sha256' AND status='applied' AND applied_at IS NOT NULL AND error_message IS NULL)
 OR EXISTS (SELECT FROM dojo.schema_migration WHERE filename LIKE '121#_%' ESCAPE '#' AND filename<>'121_xp_play_save_v1.sql')
 THEN RAISE EXCEPTION 'Wrong target, owner or predecessor'; END IF;
END $target$;
DO $history$ BEGIN
 IF EXISTS (SELECT FROM dojo.schema_migration WHERE filename LIKE '122#_%' ESCAPE '#') THEN RAISE EXCEPTION 'Already recorded'; END IF;
END $history$;
CREATE TABLE dojo.xp_build_receipt (
 request_id uuid PRIMARY KEY, digest bytea NOT NULL, response jsonb NOT NULL,
 recorded_at timestamptz NOT NULL DEFAULT now(), caller name NOT NULL DEFAULT session_user
);
INSERT INTO dojo.xp_criterion(kind,code,version,label,unit,valid_from)
SELECT 'bricks',code,1,label,'assessment',date '0001-01-01' FROM (VALUES
 ('build','Build experience'),('display','Display appeal'),('creativity','Creativity'),('figures','Figures'),('value','Value')) c(code,label);
-- Legacy days have no change row and therefore no known completion state.
CREATE TABLE dojo.xp_build_change (
 event uuid REFERENCES dojo.xp_build, revision integer CHECK(revision>0),
 request_id uuid NOT NULL UNIQUE REFERENCES dojo.xp_build_receipt DEFERRABLE INITIALLY DEFERRED,
 previous_bags text, bags text NOT NULL CHECK(btrim(bags)<>''),
 status text NOT NULL CHECK(status IN ('finished','in-progress')),
 opinion uuid REFERENCES dojo.xp_opinion, PRIMARY KEY(event,revision)
);
CREATE TABLE dojo.xp_build_participant(event uuid REFERENCES dojo.xp_build, label text CHECK(btrim(label)<>''), PRIMARY KEY(event,label));
CREATE TABLE dojo.xp_build_image(event uuid REFERENCES dojo.xp_build, path text, PRIMARY KEY(event,path));
CREATE TABLE dojo.xp_kit_theme(subject uuid REFERENCES dojo.xp_kit, theme text CHECK(btrim(theme)<>''), PRIMARY KEY(subject,theme));
CREATE FUNCTION dojo.xp_build_save_v1(p_id uuid,p jsonb,p_hash text) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,pg_temp AS $save$
DECLARE prior dojo.xp_build_receipt%ROWTYPE; result jsonb; eid uuid; sid uuid; d date; ord integer; lot_id bigint; old_bags text; rid uuid; first_code text; oid_saved uuid;
BEGIN
 IF p_id IS NULL OR jsonb_typeof(p) IS DISTINCT FROM 'object' OR p_hash IS NULL OR p_hash !~ '^[0-9a-f]{64}$' THEN RAISE EXCEPTION 'Invalid envelope'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('xp_build_save_v1:'||p_id,0));
 SELECT * INTO prior FROM dojo.xp_build_receipt WHERE request_id=p_id;
 IF FOUND THEN
   IF prior.digest<>sha256(convert_to(p::text,'UTF8')) OR prior.response->>'fingerprint'<>p_hash THEN RAISE EXCEPTION 'Request conflict'; END IF;
   RETURN prior.response;
 END IF;
 d:=(p->>'on')::date;
 IF d IS NULL OR NOT isfinite(d) OR d>(now() AT TIME ZONE 'America/Chicago')::date THEN RAISE EXCEPTION 'Invalid date'; END IF;
 sid:=(p->>'subject')::uuid;
 IF (p->>'legoId') IS NULL OR p->>'legoId' !~ '^[0-9]{4,7}$' THEN RAISE EXCEPTION 'Invalid set'; END IF;
 IF p ? 'newKit' THEN
   IF EXISTS(SELECT FROM dojo.bricks_header WHERE lego_id=p->>'legoId') THEN RAISE EXCEPTION 'Reconcile legacy set'; END IF;
   INSERT INTO dojo.xp_subject(id,kind,canonical,display_name) VALUES(sid,'bricks',p->>'legoId',p#>>'{newKit,name}');
   INSERT INTO dojo.xp_kit(subject,subset,lego_id,tag,pieces)
   VALUES(sid,'lego',p->>'legoId',p#>>'{newKit,tag}',(p#>>'{newKit,pieces}')::integer);
 END IF;
 PERFORM 1 FROM dojo.xp_subject s JOIN dojo.xp_kit k ON k.subject=s.id
 WHERE s.id=sid AND s.retired_at IS NULL AND s.canonical=p->>'legoId' AND k.lego_id=s.canonical FOR UPDATE OF s;
 IF NOT FOUND THEN RAISE EXCEPTION 'Unknown kit'; END IF;
 SELECT event,bags INTO eid,old_bags FROM dojo.xp_build WHERE subject=sid AND day=d FOR UPDATE;
 IF FOUND THEN
   SELECT coalesce(max(revision),0) INTO ord FROM dojo.xp_build_change WHERE event=eid;
   IF old_bags IS DISTINCT FROM (p#>>'{replace,expectedBags}') OR ord IS DISTINCT FROM (p#>>'{replace,revision}')::integer
   THEN RAISE EXCEPTION 'Confirm current day and replacement total'; END IF;
   UPDATE dojo.xp_build SET bags=p->>'bags' WHERE event=eid;
 ELSE
   IF p ? 'replace' THEN RAISE EXCEPTION 'Missing build day'; END IF;
   ord:=0;
   INSERT INTO dojo.xp_event(subject,kind,occurred_on,actor) VALUES(sid,'bricks',d,'owner') RETURNING id INTO eid;
   INSERT INTO dojo.xp_build(event,subject,day,bags) VALUES(eid,sid,d,p->>'bags');
 END IF;
 INSERT INTO dojo.xp_build_participant SELECT eid,value FROM jsonb_array_elements_text(p->'participants') ON CONFLICT DO NOTHING;
 INSERT INTO dojo.xp_build_image SELECT eid,value FROM jsonb_array_elements_text(p->'images') ON CONFLICT DO NOTHING;
 INSERT INTO dojo.xp_kit_theme SELECT sid,value FROM jsonb_array_elements_text(p->'themes') ON CONFLICT DO NOTHING;
 IF p ? 'review' THEN
   SELECT id INTO STRICT rid FROM dojo.xp_reviewer WHERE identity_kind='owner';
   SELECT min(key) INTO first_code FROM jsonb_each_text(p#>'{review,answers}');
   INSERT INTO dojo.xp_opinion(subject,kind,event,reviewer) VALUES(sid,'bricks',eid,rid) RETURNING id INTO oid_saved;
   INSERT INTO dojo.xp_revision(opinion,kind,revision,effective_on,actor,score,verdict,answer_code,answer_version)
   VALUES(oid_saved,'bricks',1,d,'owner',(p#>>'{review,score}')::numeric,p#>>'{review,verdict}',first_code,CASE WHEN first_code IS NOT NULL THEN 1 END);
   INSERT INTO dojo.xp_answer SELECT oid_saved,1,'bricks',key,1,value FROM jsonb_each_text(p#>'{review,answers}');
 END IF;
 INSERT INTO dojo.xp_build_change(event,revision,request_id,previous_bags,bags,status,opinion)
 VALUES(eid,ord+1,p_id,old_bags,p->>'bags',p->>'status',oid_saved);
 result:=jsonb_build_object('ok',true,'outcome','saved','requestId',p_id,'fingerprint',p_hash,'id',eid,'on',d,'lot',lot_id::text);
 INSERT INTO dojo.xp_build_receipt(request_id,digest,response) VALUES(p_id,sha256(convert_to(p::text,'UTF8')),result);
 RETURN result;
END;$save$;
REVOKE ALL ON FUNCTION dojo.xp_build_save_v1(uuid,jsonb,text) FROM PUBLIC;

DO $rights$
BEGIN
 IF EXISTS (SELECT FROM pg_class c WHERE relnamespace='dojo'::regnamespace AND left(relname,3)='xp_'
    AND (relowner<>'tullyelly_admin'::regrole OR EXISTS
      (SELECT FROM aclexplode(c.relacl) a WHERE a.grantee<>c.relowner)
      OR EXISTS (SELECT FROM pg_attribute WHERE attrelid=c.oid AND attacl IS NOT NULL)
      OR EXISTS (SELECT FROM pg_constraint WHERE conrelid=c.oid AND NOT convalidated)
      OR EXISTS (SELECT FROM pg_index WHERE indrelid=c.oid AND NOT indisvalid)))
 THEN RAISE EXCEPTION 'Unexpected experience ownership, ACL, constraint or index'; END IF;
END $rights$;
DO $verify$ BEGIN
 -- DataGrip may transmit the complete dollar-quoted source with CRLF.
 IF NOT EXISTS (SELECT FROM pg_proc WHERE oid='dojo.xp_build_save_v1(uuid,jsonb,text)'::regprocedure
   AND encode(sha256(convert_to(prosrc,'UTF8')),'hex') IN (
    'b46790382b4a159a4f3480d9c534f460121d6d285448521355415403cfe53eed',
    '29ca108aae1013d3a61650f0c97dd9f2afc9309191e6f3cda51be74ed1258d99'))
 THEN RAISE EXCEPTION '122 capture function body differs from both reviewed line endings'; END IF;
 IF NOT EXISTS (SELECT FROM pg_proc WHERE oid='dojo.xp_build_save_v1(uuid,jsonb,text)'::regprocedure
   AND proowner=current_user::regrole AND NOT prosecdef
   AND proconfig=ARRAY['search_path=pg_catalog, pg_temp'] AND proacl IS NOT NULL
   AND NOT EXISTS (SELECT FROM aclexplode(proacl) a WHERE a.grantee<>proowner))
 THEN RAISE EXCEPTION '122 capture owner, execution mode, search path or ACL mismatch'; END IF;
 IF EXISTS(SELECT FROM dojo.xp_build_receipt) OR (EXISTS(SELECT FROM dojo.xp_build_change) OR (SELECT count(*) FROM dojo.xp_criterion WHERE kind='bricks' AND version=1)<>5
 OR (SELECT count(*) FROM dojo.xp_reviewer WHERE identity_kind='owner')<>1
 OR to_regclass('dojo.xp_build_image') IS NULL OR to_regclass('dojo.xp_kit_theme') IS NULL OR to_regclass('dojo.xp_build_participant') IS NULL
 OR NOT EXISTS(SELECT FROM pg_proc WHERE pronamespace='automation_api'::regnamespace AND proname='bricks_save_v1' AND prosecdef AND has_function_privilege('bricks_runtime_prod',oid,'EXECUTE')))
 THEN RAISE EXCEPTION '122 unexpected capture receipts or missing domain prerequisites'; END IF;
END $verify$;
COMMIT;
