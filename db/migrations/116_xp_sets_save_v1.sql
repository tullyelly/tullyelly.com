-- WU-1653. Owner only. No runtime role, activation or grants.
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
 OR NOT EXISTS (SELECT FROM dojo.schema_migration WHERE filename='115_xp_trade_save_v1.sql'
   AND checksum='bb1c1951603a774cc8f5aacb57bd58cbf707d82aaf1f5f85a86a285e20e90004' AND checksum_algorithm='sha256' AND status='applied' AND applied_at IS NOT NULL AND error_message IS NULL)
 OR EXISTS (SELECT FROM dojo.schema_migration WHERE filename LIKE '115#_%' ESCAPE '#' AND filename<>'115_xp_trade_save_v1.sql')
 THEN RAISE EXCEPTION 'Wrong target, owner or predecessor'; END IF;
END $target$;
DO $history$ BEGIN
 IF EXISTS (SELECT FROM dojo.schema_migration WHERE filename LIKE '116#_%' ESCAPE '#') THEN RAISE EXCEPTION 'Already recorded'; END IF;
END $history$;
CREATE TABLE dojo.xp_sets_receipt (
 request_id uuid PRIMARY KEY, digest bytea NOT NULL, response jsonb NOT NULL,
 recorded_at timestamptz NOT NULL DEFAULT now(), caller name NOT NULL DEFAULT session_user
);
CREATE TABLE dojo.xp_set_change(
 event uuid PRIMARY KEY REFERENCES dojo.xp_event, snapshot integer NOT NULL REFERENCES dojo.set_collector_snapshot,
 previous_count integer, owned integer NOT NULL CHECK(owned>=0), reason text
);
CREATE INDEX xp_set_change_day ON dojo.xp_set_change(snapshot);
CREATE FUNCTION dojo.xp_sets_save_v1(p_id uuid,p jsonb,p_hash text) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,pg_temp AS $save$
DECLARE prior dojo.xp_sets_receipt%ROWTYPE; result jsonb; eid uuid; sid uuid; d date; ord integer; lot_id bigint;header_id integer; capacity integer; base_id integer; starting integer; base_day date; target_count integer; opinion_id uuid;
BEGIN
 IF p_id IS NULL OR jsonb_typeof(p) IS DISTINCT FROM 'object' OR p_hash IS NULL OR p_hash !~ '^[0-9a-f]{64}$' THEN RAISE EXCEPTION 'Invalid envelope'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('xp_sets_save_v1:'||p_id,0));
 SELECT * INTO prior FROM dojo.xp_sets_receipt WHERE request_id=p_id;
 IF FOUND THEN
   IF prior.digest<>sha256(convert_to(p::text,'UTF8')) OR prior.response->>'fingerprint'<>p_hash THEN RAISE EXCEPTION 'Request conflict'; END IF;
   RETURN prior.response;
 END IF;
 d:=(p->>'on')::date;
 IF d IS NULL OR NOT isfinite(d) OR d>(now() AT TIME ZONE 'America/Chicago')::date THEN RAISE EXCEPTION 'Invalid date'; END IF;
 sid:=(p->>'subject')::uuid;
 PERFORM 1 FROM dojo.xp_subject WHERE id=sid AND retired_at IS NULL AND kind='sets' FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Unknown subject'; END IF;
 SELECT coalesce(max(stop),0)+1 INTO ord FROM dojo.xp_event WHERE subject=sid AND occurred_on=d;
 IF (p->>'stop')::integer IS DISTINCT FROM ord THEN RAISE EXCEPTION 'Check repeat or stale stop'; END IF;
 INSERT INTO dojo.xp_event(subject,kind,occurred_on,stop,actor) VALUES(sid,'sets',d,ord,'owner') RETURNING id INTO eid;
 SELECT h.id,h.total_cards INTO STRICT header_id,capacity FROM dojo.xp_card_set c JOIN dojo.set_collector_header h ON h.id=c.header
 WHERE c.subject=sid AND h.set_slug=p->>'slug' FOR UPDATE OF h;
 SELECT id,cards_owned,snapshot_date INTO base_id,starting,base_day FROM dojo.set_collector_snapshot
 WHERE set_collector_header_id=header_id AND snapshot_date<=d ORDER BY snapshot_date DESC LIMIT 1 FOR UPDATE;
 IF base_id IS DISTINCT FROM (p->>'baseId')::integer OR starting IS DISTINCT FROM (p->>'expected')::integer
 OR capacity IS DISTINCT FROM (p->>'capacity')::integer THEN RAISE EXCEPTION 'Stale measurement'; END IF;
 IF p->>'mode'='add' AND starting IS NOT NULL AND (p->>'value')::integer>0 THEN target_count:=starting+(p->>'value')::integer;
 ELSIF p->>'mode'='replace' THEN target_count:=(p->>'value')::integer;
 ELSE RAISE EXCEPTION 'Invalid change'; END IF;
 IF target_count IS NULL OR target_count<0 OR target_count>capacity OR starting=target_count THEN RAISE EXCEPTION 'Check balance'; END IF;
 IF base_day=d THEN
  IF p->>'mode'='replace' AND nullif(btrim(p->>'reason'),'') IS NULL THEN RAISE EXCEPTION 'Correction reason required'; END IF;
  IF EXISTS(SELECT FROM dojo.xp_set_allocation WHERE snapshot=base_id) THEN RAISE EXCEPTION 'Review allocations first'; END IF;
  UPDATE dojo.set_collector_snapshot SET cards_owned=target_count,updated_at=now(),updated_by='owner' WHERE id=base_id;
 ELSE
  INSERT INTO dojo.set_collector_snapshot(set_collector_header_id,snapshot_date,cards_owned,created_by) VALUES(header_id,d,target_count,'owner') RETURNING id INTO base_id;
 END IF;
 INSERT INTO dojo.xp_set_change VALUES(eid,base_id,starting,target_count,p->>'reason');
 IF p ? 'score' THEN
  INSERT INTO dojo.xp_opinion(subject,kind,event,reviewer) VALUES(sid,'sets',eid,(SELECT id FROM dojo.xp_reviewer WHERE identity_kind='owner')) RETURNING id INTO opinion_id;
  INSERT INTO dojo.xp_revision(opinion,kind,revision,effective_on,actor,score) VALUES(opinion_id,'sets',1,d,'owner',(p->>'score')::numeric);
 END IF;
 result:=jsonb_build_object('ok',true,'outcome','saved','requestId',p_id,'fingerprint',p_hash,'id',eid,'on',d,'lot',lot_id::text);
 INSERT INTO dojo.xp_sets_receipt(request_id,digest,response) VALUES(p_id,sha256(convert_to(p::text,'UTF8')),result);
 RETURN result;
END;$save$;
REVOKE ALL ON FUNCTION dojo.xp_sets_save_v1(uuid,jsonb,text) FROM PUBLIC;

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
 IF NOT EXISTS (SELECT FROM pg_proc WHERE oid='dojo.xp_sets_save_v1(uuid,jsonb,text)'::regprocedure
   AND encode(sha256(convert_to(prosrc,'UTF8')),'hex') IN (
    'd57fd8fee5739158d3748950fa3718ecd7d7c415a4f5168ca96e7a315185323c',
    'fe96c80b34048ed67ec1787ae4332d3c69ec4ebedf00f8d7f3bb3c3d82740e8a'))
 THEN RAISE EXCEPTION '116 capture function body differs from both reviewed line endings'; END IF;
 IF NOT EXISTS (SELECT FROM pg_proc WHERE oid='dojo.xp_sets_save_v1(uuid,jsonb,text)'::regprocedure
   AND proowner=current_user::regrole AND NOT prosecdef
   AND proconfig=ARRAY['search_path=pg_catalog, pg_temp'] AND proacl IS NOT NULL
   AND NOT EXISTS (SELECT FROM aclexplode(proacl) a WHERE a.grantee<>proowner))
 THEN RAISE EXCEPTION '116 capture owner, execution mode, search path or ACL mismatch'; END IF;
 IF EXISTS(SELECT FROM dojo.xp_sets_receipt) OR (to_regclass('dojo.xp_set_change') IS NULL)
 THEN RAISE EXCEPTION '116 unexpected capture receipts or missing domain prerequisites'; END IF;
END $verify$;
COMMIT;
