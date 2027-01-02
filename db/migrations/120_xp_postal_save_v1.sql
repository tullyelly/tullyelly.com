-- WU-1657. Owner only. No runtime role, activation or grants.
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
 OR NOT EXISTS (SELECT FROM dojo.schema_migration WHERE filename='119_xp_antique_save_v1.sql'
   AND checksum='97225828531eb4aa518ec7b8765d5ec974c8ae86857a7039552d149c80566c95' AND checksum_algorithm='sha256' AND status='applied' AND applied_at IS NOT NULL AND error_message IS NULL)
 OR EXISTS (SELECT FROM dojo.schema_migration WHERE filename LIKE '119#_%' ESCAPE '#' AND filename<>'119_xp_antique_save_v1.sql')
 THEN RAISE EXCEPTION 'Wrong target, owner or predecessor'; END IF;
END $target$;
DO $history$ BEGIN
 IF EXISTS (SELECT FROM dojo.schema_migration WHERE filename LIKE '120#_%' ESCAPE '#') THEN RAISE EXCEPTION 'Already recorded'; END IF;
END $history$;
CREATE TABLE dojo.xp_postal_receipt (
 request_id uuid PRIMARY KEY, digest bytea NOT NULL, response jsonb NOT NULL,
 recorded_at timestamptz NOT NULL DEFAULT now(), caller name NOT NULL DEFAULT session_user
);
INSERT INTO dojo.xp_criterion(kind,code,version,label,unit,valid_from)
SELECT 'usps',code,1,label,'assessment',date '0001-01-01' FROM (VALUES
 ('service','Service'),('wait','Wait'),('convenience','Convenience')) x(code,label);
CREATE TABLE dojo.xp_postal_trade(
 visit uuid REFERENCES dojo.xp_postal, trade uuid REFERENCES dojo.xp_trade,
 PRIMARY KEY(visit,trade)
);
CREATE INDEX xp_postal_by_trade ON dojo.xp_postal_trade(trade,visit);
CREATE FUNCTION dojo.xp_postal_save_v1(p_id uuid,p jsonb,p_hash text) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,pg_temp AS $save$
DECLARE prior dojo.xp_postal_receipt%ROWTYPE; result jsonb; eid uuid; sid uuid; d date; ord integer; lot_id bigint; item jsonb; first_code text; opinion_id uuid;
BEGIN
 IF p_id IS NULL OR jsonb_typeof(p) IS DISTINCT FROM 'object' OR p_hash IS NULL OR p_hash !~ '^[0-9a-f]{64}$' THEN RAISE EXCEPTION 'Invalid envelope'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('xp_postal_save_v1:'||p_id,0));
 SELECT * INTO prior FROM dojo.xp_postal_receipt WHERE request_id=p_id;
 IF FOUND THEN
   IF prior.digest<>sha256(convert_to(p::text,'UTF8')) OR prior.response->>'fingerprint'<>p_hash THEN RAISE EXCEPTION 'Request conflict'; END IF;
   RETURN prior.response;
 END IF;
 d:=(p->>'on')::date;
 IF d IS NULL OR NOT isfinite(d) OR d>(now() AT TIME ZONE 'America/Chicago')::date THEN RAISE EXCEPTION 'Invalid date'; END IF;
 sid:=(p->>'subject')::uuid;
 PERFORM 1 FROM dojo.xp_subject WHERE id=sid AND retired_at IS NULL AND kind='usps' FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Unknown subject'; END IF;
 SELECT coalesce(max(stop),0)+1 INTO ord FROM dojo.xp_event WHERE subject=sid AND occurred_on=d;
 IF (p->>'stop')::integer IS DISTINCT FROM ord THEN RAISE EXCEPTION 'Check repeat or stale stop'; END IF;
 INSERT INTO dojo.xp_event(subject,kind,occurred_on,stop,actor) VALUES(sid,'usps',d,ord,'owner') RETURNING id INTO eid;
 PERFORM 1 FROM dojo.xp_office o JOIN dojo.xp_subject s ON s.id=o.subject
 WHERE o.subject=sid AND s.canonical=p->>'citySlug' AND o.state=p->>'state' FOR SHARE OF o;
 IF NOT FOUND THEN RAISE EXCEPTION 'Check postal location'; END IF;
 INSERT INTO dojo.xp_postal(event,subject,day) VALUES(eid,sid,d);
 FOR item IN SELECT value FROM jsonb_array_elements(p->'trades') LOOP
  INSERT INTO dojo.xp_postal_trade(visit,trade)
  SELECT eid,x.subject FROM dojo.xp_trade x JOIN dojo.tcdb_trade t ON t.id=x.trade_pk
  JOIN dojo.xp_subject s ON s.id=x.subject WHERE s.retired_at IS NULL
  AND x.subject=(item->>'subject')::uuid AND t.trade_id=item->>'tradeId'
  AND s.canonical=t.trade_id FOR SHARE OF x,t,s;
  IF NOT FOUND THEN RAISE EXCEPTION 'Unverified trade association'; END IF;
 END LOOP;
 SELECT min(key) INTO first_code FROM jsonb_each_text(p->'answers');
 IF first_code IS NOT NULL OR p ? 'score' OR p ? 'verdict' THEN
  INSERT INTO dojo.xp_opinion(subject,kind,event,reviewer) VALUES(sid,'usps',eid,(SELECT id FROM dojo.xp_reviewer WHERE identity_kind='owner')) RETURNING id INTO opinion_id;
  INSERT INTO dojo.xp_revision(opinion,kind,revision,effective_on,actor,score,verdict,answer_code,answer_version)
  VALUES(opinion_id,'usps',1,d,'owner',(p->>'score')::numeric,p->>'verdict',first_code,CASE WHEN first_code IS NOT NULL THEN 1 END);
  INSERT INTO dojo.xp_answer SELECT opinion_id,1,'usps',key,1,value FROM jsonb_each_text(p->'answers');
 END IF;
 result:=jsonb_build_object('ok',true,'outcome','saved','requestId',p_id,'fingerprint',p_hash,'id',eid,'on',d,'lot',lot_id::text);
 INSERT INTO dojo.xp_postal_receipt(request_id,digest,response) VALUES(p_id,sha256(convert_to(p::text,'UTF8')),result);
 RETURN result;
END;$save$;
REVOKE ALL ON FUNCTION dojo.xp_postal_save_v1(uuid,jsonb,text) FROM PUBLIC;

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
 IF NOT EXISTS (SELECT FROM pg_proc WHERE oid='dojo.xp_postal_save_v1(uuid,jsonb,text)'::regprocedure
   AND encode(sha256(convert_to(prosrc,'UTF8')),'hex') IN (
    '5aea9a4a87fa03c63a7a99427f1aa58d61f813c18b59b338d15f0a00d0102188',
    'd16da2829a12b1b30b5217086f5dd728566a66860184e143c0838a6e884c581e'))
 THEN RAISE EXCEPTION '120 capture function body differs from both reviewed line endings'; END IF;
 IF NOT EXISTS (SELECT FROM pg_proc WHERE oid='dojo.xp_postal_save_v1(uuid,jsonb,text)'::regprocedure
   AND proowner=current_user::regrole AND NOT prosecdef
   AND proconfig=ARRAY['search_path=pg_catalog, pg_temp'] AND proacl IS NOT NULL
   AND NOT EXISTS (SELECT FROM aclexplode(proacl) a WHERE a.grantee<>proowner))
 THEN RAISE EXCEPTION '120 capture owner, execution mode, search path or ACL mismatch'; END IF;
 IF EXISTS(SELECT FROM dojo.xp_postal_receipt) OR (EXISTS(SELECT FROM dojo.xp_postal_trade) OR to_regclass('dojo.xp_postal_by_trade') IS NULL OR (SELECT count(*) FROM dojo.xp_reviewer WHERE identity_kind='owner')<>1 OR (SELECT count(*) FROM dojo.xp_criterion WHERE kind='usps' AND version=1)<>3)
 THEN RAISE EXCEPTION '120 unexpected capture receipts or missing domain prerequisites'; END IF;
END $verify$;
COMMIT;
