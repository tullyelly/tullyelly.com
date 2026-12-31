-- WU-1658. Owner only. No runtime role, activation or grants.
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
 OR NOT EXISTS (SELECT FROM dojo.schema_migration WHERE filename='120_xp_postal_save_v1.sql'
   AND checksum='4fe8fc4c1e2e8c75b7b23bf956d7093ad0bfe2cf5d23d3416649029b32839881' AND checksum_algorithm='sha256' AND status='applied' AND applied_at IS NOT NULL AND error_message IS NULL)
 OR EXISTS (SELECT FROM dojo.schema_migration WHERE filename LIKE '120#_%' ESCAPE '#' AND filename<>'120_xp_postal_save_v1.sql')
 THEN RAISE EXCEPTION 'Wrong target, owner or predecessor'; END IF;
END $target$;
DO $history$ BEGIN
 IF EXISTS (SELECT FROM dojo.schema_migration WHERE filename LIKE '121#_%' ESCAPE '#') THEN RAISE EXCEPTION 'Already recorded'; END IF;
END $history$;
CREATE TABLE dojo.xp_play_receipt (
 request_id uuid PRIMARY KEY, digest bytea NOT NULL, response jsonb NOT NULL,
 recorded_at timestamptz NOT NULL DEFAULT now(), caller name NOT NULL DEFAULT session_user
);
INSERT INTO dojo.xp_criterion(kind,code,version,label,unit,valid_from)
SELECT 'save-point',code,1,initcap(code),'assessment',date '0001-01-01'
FROM unnest(ARRAY['gameplay','story','graphics','replayability','value']) AS c(code);
ALTER TABLE dojo.xp_play ADD COLUMN platform text, ADD COLUMN achievement text, ADD COLUMN completed boolean;
CREATE TABLE dojo.xp_play_companion (
 event uuid REFERENCES dojo.xp_play, label text CHECK(btrim(label)<>''),
 PRIMARY KEY(event,label)
);
CREATE UNIQUE INDEX xp_game_reviewer ON dojo.xp_opinion(subject,reviewer)
 WHERE kind='save-point' AND event IS NULL;
CREATE FUNCTION dojo.xp_play_save_v1(p_id uuid,p jsonb,p_hash text) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,pg_temp AS $save$
DECLARE prior dojo.xp_play_receipt%ROWTYPE; result jsonb; eid uuid; sid uuid; d date; ord integer; lot_id bigint; rid uuid; run_id uuid; rev integer:=1; first_code text;
BEGIN
 IF p_id IS NULL OR jsonb_typeof(p) IS DISTINCT FROM 'object' OR p_hash IS NULL OR p_hash !~ '^[0-9a-f]{64}$' THEN RAISE EXCEPTION 'Invalid envelope'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('xp_play_save_v1:'||p_id,0));
 SELECT * INTO prior FROM dojo.xp_play_receipt WHERE request_id=p_id;
 IF FOUND THEN
   IF prior.digest<>sha256(convert_to(p::text,'UTF8')) OR prior.response->>'fingerprint'<>p_hash THEN RAISE EXCEPTION 'Request conflict'; END IF;
   RETURN prior.response;
 END IF;
 d:=(p->>'on')::date;
 IF d IS NULL OR NOT isfinite(d) OR d>(now() AT TIME ZONE 'America/Chicago')::date THEN RAISE EXCEPTION 'Invalid date'; END IF;
 sid:=(p->>'subject')::uuid;
 PERFORM 1 FROM dojo.xp_subject WHERE id=sid AND retired_at IS NULL AND kind='save-point' FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Unknown subject'; END IF;

 PERFORM 1 FROM dojo.xp_game WHERE subject=sid;
 IF NOT FOUND THEN RAISE EXCEPTION 'Unknown game'; END IF;
 IF p->>'action'='session' THEN
   SELECT coalesce(max(stop),0)+1 INTO ord FROM dojo.xp_event WHERE subject=sid AND occurred_on=d;
 IF (p->>'stop')::integer IS DISTINCT FROM ord THEN RAISE EXCEPTION 'Check repeat or stale stop'; END IF;
 INSERT INTO dojo.xp_event(subject,kind,occurred_on,stop,actor) VALUES(sid,'save-point',d,ord,'owner') RETURNING id INTO eid;
   run_id:=(p->>'run')::uuid;
   IF p ? 'newRun' THEN
     IF run_id IS NOT NULL OR nullif(btrim(p->>'newRun'),'') IS NULL THEN RAISE EXCEPTION 'Ambiguous run'; END IF;
     INSERT INTO dojo.xp_run(game,run_key) VALUES(sid,p->>'newRun') RETURNING id INTO run_id;
   END IF;
   INSERT INTO dojo.xp_play(event,subject,day,run,progress,minutes,platform,achievement,completed)
   VALUES(eid,sid,d,run_id,p->>'progress',(p->>'minutes')::integer,p->>'platform',p->>'achievement',(p->>'completed')::boolean);
   INSERT INTO dojo.xp_play_companion SELECT eid,value FROM jsonb_array_elements_text(p->'companions');
 ELSIF p->>'action'='review' THEN
   IF p ? 'guest' THEN
     rid:=(p->>'guest')::uuid;
     IF p ? 'newLabel' THEN
       INSERT INTO dojo.xp_reviewer(id,identity_kind,label) VALUES(rid,'guest',p->>'newLabel');
     END IF;
     PERFORM 1 FROM dojo.xp_reviewer WHERE id=rid AND identity_kind='guest';
     IF NOT FOUND THEN RAISE EXCEPTION 'Unknown guest'; END IF;
   ELSE
     SELECT id INTO STRICT rid FROM dojo.xp_reviewer WHERE identity_kind='owner';
   END IF;
   IF p ? 'change' THEN
     SELECT id INTO STRICT eid FROM dojo.xp_opinion WHERE id=(p#>>'{change,opinion}')::uuid
       AND subject=sid AND reviewer=rid AND event IS NULL AND kind='save-point' FOR UPDATE;
     SELECT max(revision)+1 INTO rev FROM dojo.xp_revision WHERE opinion=eid;
     IF rev IS NULL OR rev-1 IS DISTINCT FROM (p#>>'{change,expectedRevision}')::integer THEN RAISE EXCEPTION 'Stale opinion'; END IF;
   ELSE
     INSERT INTO dojo.xp_opinion(subject,kind,reviewer) VALUES(sid,'save-point',rid) RETURNING id INTO eid;
   END IF;
   SELECT min(key) INTO first_code FROM jsonb_each_text(p->'answers');
   INSERT INTO dojo.xp_revision(opinion,kind,revision,effective_on,actor,reason,score,verdict,answer_code,answer_version)
   VALUES(eid,'save-point',rev,d,'owner',p#>>'{change,reason}',(p->>'score')::numeric,p->>'verdict',first_code,CASE WHEN first_code IS NOT NULL THEN 1 END);
   INSERT INTO dojo.xp_answer SELECT eid,rev,'save-point',key,1,value FROM jsonb_each_text(p->'answers');
 ELSE RAISE EXCEPTION 'Unknown action'; END IF;
 result:=jsonb_build_object('ok',true,'outcome','saved','requestId',p_id,'fingerprint',p_hash,'id',eid,'on',d,'lot',lot_id::text);
 INSERT INTO dojo.xp_play_receipt(request_id,digest,response) VALUES(p_id,sha256(convert_to(p::text,'UTF8')),result);
 RETURN result;
END;$save$;
REVOKE ALL ON FUNCTION dojo.xp_play_save_v1(uuid,jsonb,text) FROM PUBLIC;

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
 IF NOT EXISTS (SELECT FROM pg_proc WHERE oid='dojo.xp_play_save_v1(uuid,jsonb,text)'::regprocedure
   AND encode(sha256(convert_to(prosrc,'UTF8')),'hex') IN (
    'bf51f452736c5b32bce369c52c29c0a1d24ef76e7a22ff37533fd760f049a7b4',
    '9e39ee26e9d98739f1ed0386989b6da02c8a4a30bd2eb6748592fae76dfcb9b6'))
 THEN RAISE EXCEPTION '121 capture function body differs from both reviewed line endings'; END IF;
 IF NOT EXISTS (SELECT FROM pg_proc WHERE oid='dojo.xp_play_save_v1(uuid,jsonb,text)'::regprocedure
   AND proowner=current_user::regrole AND NOT prosecdef
   AND proconfig=ARRAY['search_path=pg_catalog, pg_temp'] AND proacl IS NOT NULL
   AND NOT EXISTS (SELECT FROM aclexplode(proacl) a WHERE a.grantee<>proowner))
 THEN RAISE EXCEPTION '121 capture owner, execution mode, search path or ACL mismatch'; END IF;
 IF EXISTS(SELECT FROM dojo.xp_play_receipt) OR (to_regclass('dojo.xp_play_companion') IS NULL OR to_regclass('dojo.xp_game_reviewer') IS NULL
 OR (SELECT count(*) FROM dojo.xp_criterion WHERE kind='save-point' AND version=1)<>5
 OR (SELECT count(*) FROM dojo.xp_reviewer WHERE identity_kind='owner')<>1
 OR EXISTS(SELECT FROM dojo.xp_play) OR EXISTS(SELECT FROM dojo.xp_run))
 THEN RAISE EXCEPTION '121 unexpected capture receipts or missing domain prerequisites'; END IF;
END $verify$;
COMMIT;
