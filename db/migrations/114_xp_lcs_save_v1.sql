-- WU-1651. Owner only. No runtime role, activation or grants.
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
 OR NOT EXISTS (SELECT FROM dojo.schema_migration WHERE filename='113_experience_history.sql'
   AND checksum='6b124578ed11fede1910fbd1081d22265068a9c2576df523cc1dd81ae0d7ee19' AND checksum_algorithm='sha256' AND status='applied' AND applied_at IS NOT NULL AND error_message IS NULL)
 OR EXISTS (SELECT FROM dojo.schema_migration WHERE filename LIKE '113#_%' ESCAPE '#' AND filename<>'113_experience_history.sql')
 THEN RAISE EXCEPTION 'Wrong target, owner or predecessor'; END IF;
END $target$;
DO $history$ BEGIN
 IF EXISTS (SELECT FROM dojo.schema_migration WHERE filename LIKE '114#_%' ESCAPE '#') THEN RAISE EXCEPTION 'Already recorded'; END IF;
END $history$;
CREATE TABLE dojo.xp_lcs_receipt (
 request_id uuid PRIMARY KEY, digest bytea NOT NULL, response jsonb NOT NULL,
 recorded_at timestamptz NOT NULL DEFAULT now(), caller name NOT NULL DEFAULT session_user
);
INSERT INTO dojo.xp_reviewer(identity_kind) VALUES ('owner') ON CONFLICT DO NOTHING;
INSERT INTO dojo.xp_criterion(kind,code,version,label,unit,valid_from)
SELECT 'lcs',code,1,label,'assessment',date '0001-01-01' FROM (VALUES
 ('dig','The Dig'),('singles','Singles'),('wax','Wax'),('set-building','Set Building'),('experience','Experience')) x(code,label);
CREATE TABLE dojo.xp_shop_report(
 event uuid PRIMARY KEY REFERENCES dojo.xp_visit, venue text NOT NULL CHECK(venue IN ('hobby','retail')),
 recommendation text CHECK(recommendation IN ('road-trip','in-town','nearby','once')),
 notes text, reference_text text, specialties text, seating boolean, team_boxes boolean, dollar_boxes boolean,
 variety text, wax_price text, singles_price text, box_price text
);
CREATE FUNCTION dojo.xp_lcs_save_v1(p_id uuid,p jsonb,p_hash text) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,pg_temp AS $save$
DECLARE prior dojo.xp_lcs_receipt%ROWTYPE; result jsonb; eid uuid; sid uuid; d date; ord integer; lot_id bigint; first_code text; opinion_id uuid;
BEGIN
 IF p_id IS NULL OR jsonb_typeof(p) IS DISTINCT FROM 'object' OR p_hash IS NULL OR p_hash !~ '^[0-9a-f]{64}$' THEN RAISE EXCEPTION 'Invalid envelope'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('xp_lcs_save_v1:'||p_id,0));
 SELECT * INTO prior FROM dojo.xp_lcs_receipt WHERE request_id=p_id;
 IF FOUND THEN
   IF prior.digest<>sha256(convert_to(p::text,'UTF8')) OR prior.response->>'fingerprint'<>p_hash THEN RAISE EXCEPTION 'Request conflict'; END IF;
   RETURN prior.response;
 END IF;
 d:=(p->>'on')::date;
 IF d IS NULL OR NOT isfinite(d) OR d>(now() AT TIME ZONE 'America/Chicago')::date THEN RAISE EXCEPTION 'Invalid date'; END IF;
 sid:=(p->>'subject')::uuid;
 PERFORM 1 FROM dojo.xp_subject WHERE id=sid AND retired_at IS NULL AND kind='lcs' FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Unknown subject'; END IF;
 SELECT coalesce(max(stop),0)+1 INTO ord FROM dojo.xp_event WHERE subject=sid AND occurred_on=d;
 IF (p->>'stop')::integer IS DISTINCT FROM ord THEN RAISE EXCEPTION 'Check repeat or stale stop'; END IF;
 INSERT INTO dojo.xp_event(subject,kind,occurred_on,stop,actor) VALUES(sid,'lcs',d,ord,'owner') RETURNING id INTO eid;
 INSERT INTO dojo.xp_visit(event,subject,day) VALUES(eid,sid,d);
 INSERT INTO dojo.xp_shop_report VALUES(eid,p->>'venue',p->>'recommendation',p->>'notes',p->>'reference',p->>'specialties',
  (p->>'seating')::boolean,(p->>'teamBoxes')::boolean,(p->>'dollarBoxes')::boolean,p->>'variety',p->>'waxPrice',p->>'singlesPrice',p->>'boxPrice');
 IF p ? 'acquisition' THEN
  INSERT INTO dojo.xp_lot(visit,lot_key,quantity) VALUES(eid,p#>>'{acquisition,key}',(p#>>'{acquisition,quantity}')::integer) RETURNING id INTO lot_id;
 END IF;
 SELECT min(key) INTO first_code FROM jsonb_each_text(p->'answers');
 IF first_code IS NOT NULL OR p ? 'score' THEN
  INSERT INTO dojo.xp_opinion(subject,kind,event,reviewer) VALUES(sid,'lcs',eid,(SELECT id FROM dojo.xp_reviewer WHERE identity_kind='owner')) RETURNING id INTO opinion_id;
  INSERT INTO dojo.xp_revision(opinion,kind,revision,effective_on,actor,score,answer_code,answer_version)
  VALUES(opinion_id,'lcs',1,d,'owner',(p->>'score')::numeric,first_code,CASE WHEN first_code IS NOT NULL THEN 1 END);
  INSERT INTO dojo.xp_answer SELECT opinion_id,1,'lcs',key,1,value FROM jsonb_each_text(p->'answers');
 END IF;
 result:=jsonb_build_object('ok',true,'outcome','saved','requestId',p_id,'fingerprint',p_hash,'id',eid,'on',d,'lot',lot_id::text);
 INSERT INTO dojo.xp_lcs_receipt(request_id,digest,response) VALUES(p_id,sha256(convert_to(p::text,'UTF8')),result);
 RETURN result;
END;$save$;
REVOKE ALL ON FUNCTION dojo.xp_lcs_save_v1(uuid,jsonb,text) FROM PUBLIC;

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
 IF NOT EXISTS (SELECT FROM pg_proc WHERE oid='dojo.xp_lcs_save_v1(uuid,jsonb,text)'::regprocedure
   AND encode(sha256(convert_to(prosrc,'UTF8')),'hex') IN (
    '2c12824c57f6c048398f8bd67f8d12b3bdc2928a6935f2849c6c019423ddbd75',
    'f80caccc44a5b94ec42256c756b185ae23652af81141ce1628933ab7fa225c9a'))
 THEN RAISE EXCEPTION '114 capture function body differs from both reviewed line endings'; END IF;
 IF NOT EXISTS (SELECT FROM pg_proc WHERE oid='dojo.xp_lcs_save_v1(uuid,jsonb,text)'::regprocedure
   AND proowner=current_user::regrole AND NOT prosecdef
   AND proconfig=ARRAY['search_path=pg_catalog, pg_temp'] AND proacl IS NOT NULL
   AND NOT EXISTS (SELECT FROM aclexplode(proacl) a WHERE a.grantee<>proowner))
 THEN RAISE EXCEPTION '114 capture owner, execution mode, search path or ACL mismatch'; END IF;
 IF EXISTS(SELECT FROM dojo.xp_lcs_receipt) OR (to_regclass('dojo.xp_shop_report') IS NULL OR (SELECT count(*) FROM dojo.xp_reviewer WHERE identity_kind='owner')<>1 OR (SELECT count(*) FROM dojo.xp_criterion WHERE kind='lcs' AND version=1)<>5)
 THEN RAISE EXCEPTION '114 unexpected capture receipts or missing domain prerequisites'; END IF;
END $verify$;
COMMIT;
