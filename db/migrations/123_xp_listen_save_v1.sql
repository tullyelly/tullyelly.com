-- WU-1660. Owner only. No runtime role, activation or grants.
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
 OR NOT EXISTS (SELECT FROM dojo.schema_migration WHERE filename='122_xp_build_save_v1.sql'
   AND checksum='83588661e7561efe62b825dc5869ebf5415cb650a458118071c13f23771e35fd' AND checksum_algorithm='sha256' AND status='applied' AND applied_at IS NOT NULL AND error_message IS NULL)
 OR EXISTS (SELECT FROM dojo.schema_migration WHERE filename LIKE '122#_%' ESCAPE '#' AND filename<>'122_xp_build_save_v1.sql')
 THEN RAISE EXCEPTION 'Wrong target, owner or predecessor'; END IF;
END $target$;
DO $history$ BEGIN
 IF EXISTS (SELECT FROM dojo.schema_migration WHERE filename LIKE '123#_%' ESCAPE '#') THEN RAISE EXCEPTION 'Already recorded'; END IF;
END $history$;
CREATE TABLE dojo.xp_listen_receipt (
 request_id uuid PRIMARY KEY, digest bytea NOT NULL, response jsonb NOT NULL,
 recorded_at timestamptz NOT NULL DEFAULT now(), caller name NOT NULL DEFAULT session_user
);
ALTER TABLE dojo.xp_recording ADD COLUMN edition text;
INSERT INTO dojo.xp_criterion(kind,code,version,label,unit,valid_from)
VALUES ('crates','production',1,'Production','assessment',date '0001-01-01');
CREATE FUNCTION dojo.xp_listen_save_v1(p_id uuid,p jsonb,p_hash text) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,pg_temp AS $save$
DECLARE prior dojo.xp_listen_receipt%ROWTYPE; result jsonb; eid uuid; sid uuid; d date; ord integer; lot_id bigint; rid uuid; oid_saved uuid;
BEGIN
 IF p_id IS NULL OR jsonb_typeof(p) IS DISTINCT FROM 'object' OR p_hash IS NULL OR p_hash !~ '^[0-9a-f]{64}$' THEN RAISE EXCEPTION 'Invalid envelope'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('xp_listen_save_v1:'||p_id,0));
 SELECT * INTO prior FROM dojo.xp_listen_receipt WHERE request_id=p_id;
 IF FOUND THEN
   IF prior.digest<>sha256(convert_to(p::text,'UTF8')) OR prior.response->>'fingerprint'<>p_hash THEN RAISE EXCEPTION 'Request conflict'; END IF;
   RETURN prior.response;
 END IF;
 d:=(p->>'on')::date;
 IF d IS NULL OR NOT isfinite(d) OR d>(now() AT TIME ZONE 'America/Chicago')::date THEN RAISE EXCEPTION 'Invalid date'; END IF;
 sid:=(p->>'subject')::uuid;
 IF p ? 'newRecording' THEN
   INSERT INTO dojo.xp_subject(id,kind,canonical,display_name) VALUES(sid,'crates',p->>'key',p#>>'{newRecording,title}');
   INSERT INTO dojo.xp_recording(subject,artist,release_key,edition)
   VALUES(sid,p#>>'{newRecording,artist}','discogs:'||(p#>>'{newRecording,discogsRelease}'),p#>>'{newRecording,edition}');
   INSERT INTO dojo.xp_subject_tag(subject,tag_id)
   SELECT sid,value::integer FROM jsonb_array_elements_text(p#>'{newRecording,credits}');
 END IF;
 PERFORM 1 FROM dojo.xp_subject s JOIN dojo.xp_recording r ON r.subject=s.id
 WHERE s.id=sid AND s.kind='crates' AND s.retired_at IS NULL AND s.canonical=p->>'key' FOR UPDATE OF s;
 IF NOT FOUND THEN RAISE EXCEPTION 'Unknown recording'; END IF;
 IF p->>'action'='listen' THEN
   SELECT coalesce(max(stop),0)+1 INTO ord FROM dojo.xp_event WHERE subject=sid AND occurred_on=d;
 IF (p->>'stop')::integer IS DISTINCT FROM ord THEN RAISE EXCEPTION 'Check repeat or stale stop'; END IF;
 INSERT INTO dojo.xp_event(subject,kind,occurred_on,stop,actor) VALUES(sid,'crates',d,ord,'owner') RETURNING id INTO eid;
   INSERT INTO dojo.xp_listen(event,subject,day,medium) VALUES(eid,sid,d,p->>'medium');
 ELSIF p->>'action' IS DISTINCT FROM 'review' OR NOT (p ? 'review') THEN
   RAISE EXCEPTION 'Expected listen or explicit review';
 END IF;
 IF p ? 'review' THEN
   IF p->'review' ? 'guest' THEN
     SELECT id INTO STRICT rid FROM dojo.xp_reviewer WHERE identity_kind='guest' AND id=(p#>>'{review,guest}')::uuid;
   ELSE
     SELECT id INTO STRICT rid FROM dojo.xp_reviewer WHERE identity_kind='owner';
   END IF;
   INSERT INTO dojo.xp_opinion(subject,kind,event,reviewer) VALUES(sid,'crates',eid,rid) RETURNING id INTO oid_saved;
   INSERT INTO dojo.xp_revision(opinion,kind,revision,effective_on,actor,score,verdict,assessment,answer_code,answer_version)
   VALUES(oid_saved,'crates',1,d,'owner',(p#>>'{review,score}')::numeric,p#>>'{review,replay}',p#>>'{review,words}',
    CASE WHEN p->'review' ? 'production' THEN 'production' END,CASE WHEN p->'review' ? 'production' THEN 1 END);
   IF p->'review' ? 'production' THEN
     INSERT INTO dojo.xp_answer VALUES(oid_saved,1,'crates','production',1,p#>>'{review,production}');
   END IF;
   eid:=coalesce(eid,oid_saved);
 END IF;
 result:=jsonb_build_object('ok',true,'outcome','saved','requestId',p_id,'fingerprint',p_hash,'id',eid,'on',d,'lot',lot_id::text);
 INSERT INTO dojo.xp_listen_receipt(request_id,digest,response) VALUES(p_id,sha256(convert_to(p::text,'UTF8')),result);
 RETURN result;
END;$save$;
REVOKE ALL ON FUNCTION dojo.xp_listen_save_v1(uuid,jsonb,text) FROM PUBLIC;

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
 IF NOT EXISTS (SELECT FROM pg_proc WHERE oid='dojo.xp_listen_save_v1(uuid,jsonb,text)'::regprocedure
   AND encode(sha256(convert_to(prosrc,'UTF8')),'hex') IN (
    'ec6f519cca52a9fcf5f23182042e9b66d0f58f401e2bb399e328c0d72b4a8140',
    '330a9317ff83e587bee5763a057491a549055a8802531a22eeb5b1462064465f'))
 THEN RAISE EXCEPTION '123 capture function body differs from both reviewed line endings'; END IF;
 IF NOT EXISTS (SELECT FROM pg_proc WHERE oid='dojo.xp_listen_save_v1(uuid,jsonb,text)'::regprocedure
   AND proowner=current_user::regrole AND NOT prosecdef
   AND proconfig=ARRAY['search_path=pg_catalog, pg_temp'] AND proacl IS NOT NULL
   AND NOT EXISTS (SELECT FROM aclexplode(proacl) a WHERE a.grantee<>proowner))
 THEN RAISE EXCEPTION '123 capture owner, execution mode, search path or ACL mismatch'; END IF;
 IF EXISTS(SELECT FROM dojo.xp_listen_receipt) OR (EXISTS(SELECT FROM dojo.xp_listen) OR (SELECT count(*) FROM dojo.xp_reviewer WHERE identity_kind='owner')<>1
 OR NOT EXISTS(SELECT FROM dojo.xp_criterion WHERE kind='crates' AND code='production' AND version=1)
 OR NOT EXISTS(SELECT FROM pg_attribute WHERE attrelid='dojo.xp_recording'::regclass AND attname='edition' AND NOT attisdropped))
 THEN RAISE EXCEPTION '123 unexpected capture receipts or missing domain prerequisites'; END IF;
END $verify$;
COMMIT;
