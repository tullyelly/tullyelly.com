-- WU-1652. Owner only. No runtime role, activation or grants.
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
 OR NOT EXISTS (SELECT FROM dojo.schema_migration WHERE filename='114_xp_lcs_save_v1.sql'
   AND checksum='43685d9c8cbcc3661b6ad93d9f764b7a7099ec2cf240ffd95a6be6e14e31faf2' AND checksum_algorithm='sha256' AND status='applied' AND applied_at IS NOT NULL AND error_message IS NULL)
 OR EXISTS (SELECT FROM dojo.schema_migration WHERE filename LIKE '114#_%' ESCAPE '#' AND filename<>'114_xp_lcs_save_v1.sql')
 THEN RAISE EXCEPTION 'Wrong target, owner or predecessor'; END IF;
END $target$;
DO $history$ BEGIN
 IF EXISTS (SELECT FROM dojo.schema_migration WHERE filename LIKE '115#_%' ESCAPE '#') THEN RAISE EXCEPTION 'Already recorded'; END IF;
END $history$;
CREATE TABLE dojo.xp_trade_receipt (
 request_id uuid PRIMARY KEY, digest bytea NOT NULL, response jsonb NOT NULL,
 recorded_at timestamptz NOT NULL DEFAULT now(), caller name NOT NULL DEFAULT session_user
);
CREATE TABLE dojo.xp_processing(
 event uuid PRIMARY KEY, subject uuid NOT NULL REFERENCES dojo.xp_trade, day date NOT NULL,
 kind text GENERATED ALWAYS AS ('trade'::text) STORED,
 action text NOT NULL CHECK(action IN ('sorting','finished','discovery')), notes text,
 related uuid REFERENCES dojo.xp_trade CHECK(related<>subject),
 FOREIGN KEY(event,subject,kind,day) REFERENCES dojo.xp_event(id,subject,kind,occurred_on)
);
CREATE FUNCTION dojo.xp_trade_save_v1(p_id uuid,p jsonb,p_hash text) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,pg_temp AS $save$
DECLARE prior dojo.xp_trade_receipt%ROWTYPE; result jsonb; eid uuid; sid uuid; d date; ord integer; lot_id bigint;
BEGIN
 IF p_id IS NULL OR jsonb_typeof(p) IS DISTINCT FROM 'object' OR p_hash IS NULL OR p_hash !~ '^[0-9a-f]{64}$' THEN RAISE EXCEPTION 'Invalid envelope'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('xp_trade_save_v1:'||p_id,0));
 SELECT * INTO prior FROM dojo.xp_trade_receipt WHERE request_id=p_id;
 IF FOUND THEN
   IF prior.digest<>sha256(convert_to(p::text,'UTF8')) OR prior.response->>'fingerprint'<>p_hash THEN RAISE EXCEPTION 'Request conflict'; END IF;
   RETURN prior.response;
 END IF;
 d:=(p->>'on')::date;
 IF d IS NULL OR NOT isfinite(d) OR d>(now() AT TIME ZONE 'America/Chicago')::date THEN RAISE EXCEPTION 'Invalid date'; END IF;
 sid:=(p->>'subject')::uuid;
 PERFORM 1 FROM dojo.xp_subject WHERE id=sid AND retired_at IS NULL AND kind='trade' FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Unknown subject'; END IF;
 SELECT coalesce(max(stop),0)+1 INTO ord FROM dojo.xp_event WHERE subject=sid AND occurred_on=d;
 IF (p->>'stop')::integer IS DISTINCT FROM ord THEN RAISE EXCEPTION 'Check repeat or stale stop'; END IF;
 INSERT INTO dojo.xp_event(subject,kind,occurred_on,stop,actor) VALUES(sid,'trade',d,ord,'owner') RETURNING id INTO eid;
 IF NOT EXISTS(SELECT FROM dojo.xp_trade x JOIN dojo.tcdb_trade t ON t.id=x.trade_pk
 WHERE x.subject=sid AND t.trade_id=p->>'tradeId' AND t.trade_partner_id::text=p->>'partner') THEN RAISE EXCEPTION 'Trade identity mismatch'; END IF;
 IF p->>'action' IN ('sent','received','archived') THEN
  IF EXISTS(SELECT FROM dojo.xp_milestone WHERE subject=sid AND side=p->>'action') THEN RAISE EXCEPTION 'Existing milestone'; END IF;
  INSERT INTO dojo.xp_milestone(event,subject,day,side) VALUES(eid,sid,d,p->>'action');
  IF p ? 'acquisition' THEN
   INSERT INTO dojo.xp_lot(receipt,lot_key,quantity) VALUES(eid,p#>>'{acquisition,key}',(p#>>'{acquisition,quantity}')::integer) RETURNING id INTO lot_id;
  END IF;
 ELSE
  INSERT INTO dojo.xp_processing(event,subject,day,action,notes,related) VALUES(eid,sid,d,p->>'action',p->>'notes',(p->>'related')::uuid);
 END IF;
 result:=jsonb_build_object('ok',true,'outcome','saved','requestId',p_id,'fingerprint',p_hash,'id',eid,'on',d,'lot',lot_id::text);
 INSERT INTO dojo.xp_trade_receipt(request_id,digest,response) VALUES(p_id,sha256(convert_to(p::text,'UTF8')),result);
 RETURN result;
END;$save$;
REVOKE ALL ON FUNCTION dojo.xp_trade_save_v1(uuid,jsonb,text) FROM PUBLIC;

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
 IF NOT EXISTS (SELECT FROM pg_proc WHERE oid='dojo.xp_trade_save_v1(uuid,jsonb,text)'::regprocedure
   AND encode(sha256(convert_to(prosrc,'UTF8')),'hex') IN (
    '400c14523a668d3930afe3a4ffb63a60f76306241ddba184ac80ab254c619964',
    'a01b921728f4c9347163d013ab5ac9021b6fc2ecc65d191a25ab4d76c7758032'))
 THEN RAISE EXCEPTION '115 capture function body differs from both reviewed line endings'; END IF;
 IF NOT EXISTS (SELECT FROM pg_proc WHERE oid='dojo.xp_trade_save_v1(uuid,jsonb,text)'::regprocedure
   AND proowner=current_user::regrole AND NOT prosecdef
   AND proconfig=ARRAY['search_path=pg_catalog, pg_temp'] AND proacl IS NOT NULL
   AND NOT EXISTS (SELECT FROM aclexplode(proacl) a WHERE a.grantee<>proowner))
 THEN RAISE EXCEPTION '115 capture owner, execution mode, search path or ACL mismatch'; END IF;
 IF EXISTS(SELECT FROM dojo.xp_trade_receipt) OR (to_regclass('dojo.xp_processing') IS NULL)
 THEN RAISE EXCEPTION '115 unexpected capture receipts or missing domain prerequisites'; END IF;
END $verify$;
COMMIT;
