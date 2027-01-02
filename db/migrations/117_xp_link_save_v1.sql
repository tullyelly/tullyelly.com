-- WU-1654. Owner only. No runtime role, activation or grants.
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
 OR NOT EXISTS (SELECT FROM dojo.schema_migration WHERE filename='116_xp_sets_save_v1.sql'
   AND checksum='6c5166b82528d29ff7fb40f964d5bf608f4e353809edf0f381a22e1d71aa15a1' AND checksum_algorithm='sha256' AND status='applied' AND applied_at IS NOT NULL AND error_message IS NULL)
 OR EXISTS (SELECT FROM dojo.schema_migration WHERE filename LIKE '116#_%' ESCAPE '#' AND filename<>'116_xp_sets_save_v1.sql')
 THEN RAISE EXCEPTION 'Wrong target, owner or predecessor'; END IF;
END $target$;
DO $history$ BEGIN
 IF EXISTS (SELECT FROM dojo.schema_migration WHERE filename LIKE '117#_%' ESCAPE '#') THEN RAISE EXCEPTION 'Already recorded'; END IF;
END $history$;
CREATE TABLE dojo.xp_link_receipt (
 request_id uuid PRIMARY KEY, digest bytea NOT NULL, response jsonb NOT NULL,
 recorded_at timestamptz NOT NULL DEFAULT now(), caller name NOT NULL DEFAULT session_user
);
ALTER TABLE dojo.xp_lot ADD COLUMN external_kind text CHECK(external_kind IN ('gift','private','online')),
 ADD COLUMN external_day date CHECK(isfinite(external_day)),
 DROP CONSTRAINT xp_lot_check,
 ADD CONSTRAINT xp_exact_origin CHECK(num_nonnulls(visit,receipt,external_kind)=1 AND (external_kind IS NULL)=(external_day IS NULL));
ALTER TABLE dojo.xp_batch ADD COLUMN sorting_confirmed boolean NOT NULL DEFAULT false, ADD COLUMN assigned integer CHECK(assigned>0);
CREATE INDEX xp_batch_day ON dojo.xp_batch(sorted_on,lot);
CREATE FUNCTION dojo.xp_link_save_v1(p_id uuid,p jsonb,p_hash text) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,pg_temp AS $save$
DECLARE prior dojo.xp_link_receipt%ROWTYPE; result jsonb; eid uuid; sid uuid; d date; ord integer; lot_id bigint;snap bigint; actual integer; previous integer; links bigint; used bigint; qty integer; available integer; origin date;
BEGIN
 IF p_id IS NULL OR jsonb_typeof(p) IS DISTINCT FROM 'object' OR p_hash IS NULL OR p_hash !~ '^[0-9a-f]{64}$' THEN RAISE EXCEPTION 'Invalid envelope'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('xp_link_save_v1:'||p_id,0));
 SELECT * INTO prior FROM dojo.xp_link_receipt WHERE request_id=p_id;
 IF FOUND THEN
   IF prior.digest<>sha256(convert_to(p::text,'UTF8')) OR prior.response->>'fingerprint'<>p_hash THEN RAISE EXCEPTION 'Request conflict'; END IF;
   RETURN prior.response;
 END IF;
 d:=(p->>'on')::date;
 IF d IS NULL OR NOT isfinite(d) OR d>(now() AT TIME ZONE 'America/Chicago')::date THEN RAISE EXCEPTION 'Invalid date'; END IF;
 snap:=(p->>'snapshot')::bigint;
 PERFORM pg_advisory_xact_lock(hashtextextended('snapshot:'||(p->>'family')||':'||snap,0));
 CASE p->>'family'
 WHEN 'set' THEN
  SELECT s.cards_owned,(SELECT h.cards_owned FROM dojo.set_collector_snapshot h WHERE h.set_collector_header_id=s.set_collector_header_id AND h.snapshot_date<d ORDER BY h.snapshot_date DESC LIMIT 1)
  INTO STRICT actual,previous FROM dojo.set_collector_snapshot s WHERE s.id=snap AND s.set_collector_header_id::text=p->>'owner' AND s.snapshot_date=d FOR UPDATE;
  SELECT count(*),coalesce(sum(b.assigned),0) INTO links,used FROM dojo.xp_set_allocation a JOIN dojo.xp_batch b ON b.id=a.batch WHERE a.snapshot=snap;
 WHEN 'homie' THEN
  SELECT s.card_count,(SELECT h.card_count FROM dojo.homie_tcdb_snapshot h WHERE h.homie_id=s.homie_id AND h.ranking_at<d ORDER BY h.ranking_at DESC LIMIT 1)
  INTO STRICT actual,previous FROM dojo.homie_tcdb_snapshot s WHERE s.id=snap AND s.homie_id::text=p->>'owner' AND s.ranking_at=d FOR UPDATE;
  SELECT count(*),coalesce(sum(b.assigned),0) INTO links,used FROM dojo.xp_homie_allocation a JOIN dojo.xp_batch b ON b.id=a.batch WHERE a.snapshot=snap;
 WHEN 'clan' THEN
  SELECT s.card_count,(SELECT h.card_count FROM dojo.clan_tcdb_snapshot h WHERE h.clan_id=s.clan_id AND h.sport IS NOT DISTINCT FROM s.sport AND h.ranking_at<d ORDER BY h.ranking_at DESC LIMIT 1)
  INTO STRICT actual,previous FROM dojo.clan_tcdb_snapshot s WHERE s.id=snap AND s.clan_id::text=p->>'owner' AND s.ranking_at=d FOR UPDATE;
  SELECT count(*),coalesce(sum(b.assigned),0) INTO links,used FROM dojo.xp_clan_allocation a JOIN dojo.xp_batch b ON b.id=a.batch WHERE a.snapshot=snap;
 WHEN 'category' THEN
  SELECT s.card_count,(SELECT h.card_count FROM dojo.card_category_snapshot h WHERE h.category_id=s.category_id AND h.measured_on<d ORDER BY h.measured_on DESC LIMIT 1)
  INTO STRICT actual,previous FROM dojo.card_category_snapshot s WHERE s.id=snap AND s.category_id::text=p->>'owner' AND s.measured_on=d FOR UPDATE;
  SELECT count(*),coalesce(sum(b.assigned),0) INTO links,used FROM dojo.xp_category_allocation a JOIN dojo.xp_batch b ON b.id=a.batch WHERE a.snapshot=snap;
 ELSE RAISE EXCEPTION 'Unknown family'; END CASE;
 qty:=(p->>'quantity')::integer;
 IF links IS DISTINCT FROM (p->>'expectedLinks')::integer OR actual IS DISTINCT FROM (p->>'balance')::integer
 OR (qty IS NOT NULL AND (previous IS NULL OR used+qty>actual-previous)) THEN RAISE EXCEPTION 'Check measurement and allocation'; END IF;
 IF p ? 'external' THEN
  INSERT INTO dojo.xp_lot(lot_key,external_kind,external_day) VALUES(p#>>'{external,key}',p#>>'{external,kind}',(p#>>'{external,on}')::date) RETURNING id INTO lot_id;
 ELSE lot_id:=(p->>'lot')::bigint; END IF;
 SELECT coalesce(e.occurred_on,l.external_day),l.quantity INTO STRICT origin,available
 FROM dojo.xp_lot l LEFT JOIN dojo.xp_event e ON e.id=coalesce(l.visit,l.receipt)
 WHERE l.id=lot_id AND e.withdrawn_at IS NULL AND (p ? 'external' OR l.lot_key=p->>'key') FOR UPDATE OF l;
 IF origin>d OR origin IS NULL OR (p ? 'sortedOn' AND (p->>'sortedOn')::date NOT BETWEEN origin AND d) THEN RAISE EXCEPTION 'Check source date'; END IF;
 CASE p->>'family'
 WHEN 'set' THEN
  IF EXISTS(SELECT FROM dojo.xp_set_allocation a JOIN dojo.xp_batch b ON b.id=a.batch WHERE a.snapshot=snap AND b.lot=lot_id)
  OR (available IS NOT NULL AND qty+(SELECT coalesce(sum(b.assigned),0) FROM dojo.xp_set_allocation a JOIN dojo.xp_batch b ON b.id=a.batch WHERE b.lot=lot_id)>available)
  THEN RAISE EXCEPTION 'Duplicate or excess allocation'; END IF;
 WHEN 'homie' THEN
  IF EXISTS(SELECT FROM dojo.xp_homie_allocation a JOIN dojo.xp_batch b ON b.id=a.batch WHERE a.snapshot=snap AND b.lot=lot_id)
  OR (available IS NOT NULL AND qty+(SELECT coalesce(sum(b.assigned),0) FROM dojo.xp_homie_allocation a JOIN dojo.xp_batch b ON b.id=a.batch WHERE b.lot=lot_id)>available)
  THEN RAISE EXCEPTION 'Duplicate or excess allocation'; END IF;
 WHEN 'clan' THEN
  IF EXISTS(SELECT FROM dojo.xp_clan_allocation a JOIN dojo.xp_batch b ON b.id=a.batch WHERE a.snapshot=snap AND b.lot=lot_id)
  OR (available IS NOT NULL AND qty+(SELECT coalesce(sum(b.assigned),0) FROM dojo.xp_clan_allocation a JOIN dojo.xp_batch b ON b.id=a.batch WHERE b.lot=lot_id)>available)
  THEN RAISE EXCEPTION 'Duplicate or excess allocation'; END IF;
 WHEN 'category' THEN
  IF EXISTS(SELECT FROM dojo.xp_category_allocation a JOIN dojo.xp_batch b ON b.id=a.batch WHERE a.snapshot=snap AND b.lot=lot_id)
  OR (available IS NOT NULL AND qty+(SELECT coalesce(sum(b.assigned),0) FROM dojo.xp_category_allocation a JOIN dojo.xp_batch b ON b.id=a.batch WHERE b.lot=lot_id)>available)
  THEN RAISE EXCEPTION 'Duplicate or excess allocation'; END IF;
 END CASE;
 SELECT coalesce(max(ordinal),0)+1 INTO ord FROM dojo.xp_batch WHERE lot=lot_id AND sorted_on=coalesce((p->>'sortedOn')::date,d);
 INSERT INTO dojo.xp_batch(lot,sorted_on,ordinal,assigned,sorting_confirmed) VALUES(lot_id,coalesce((p->>'sortedOn')::date,d),ord,qty,p ? 'sortedOn') RETURNING id INTO eid;
 CASE p->>'family'
 WHEN 'set' THEN INSERT INTO dojo.xp_set_allocation(snapshot,batch,evidence) VALUES(snap::integer,eid,'owner-confirmed');
 WHEN 'homie' THEN INSERT INTO dojo.xp_homie_allocation(snapshot,batch,evidence) VALUES(snap,eid,'owner-confirmed');
 WHEN 'clan' THEN INSERT INTO dojo.xp_clan_allocation(snapshot,batch,evidence) VALUES(snap,eid,'owner-confirmed');
 WHEN 'category' THEN INSERT INTO dojo.xp_category_allocation(snapshot,batch,evidence) VALUES(snap,eid,'owner-confirmed');
 END CASE;
 result:=jsonb_build_object('ok',true,'outcome','saved','requestId',p_id,'fingerprint',p_hash,'id',eid,'on',d,'lot',lot_id::text);
 INSERT INTO dojo.xp_link_receipt(request_id,digest,response) VALUES(p_id,sha256(convert_to(p::text,'UTF8')),result);
 RETURN result;
END;$save$;
REVOKE ALL ON FUNCTION dojo.xp_link_save_v1(uuid,jsonb,text) FROM PUBLIC;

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
 IF NOT EXISTS (SELECT FROM pg_proc WHERE oid='dojo.xp_link_save_v1(uuid,jsonb,text)'::regprocedure
   AND encode(sha256(convert_to(prosrc,'UTF8')),'hex') IN (
    '4c046e51b4285517a1f3c3f2b2762c753ad19a2bcbf04ca46609b035ed445bf1',
    '79509a781b957c72cf7e84465fe0f9c04bd00bd2bf6dfd4bd5bb053f3e4ca0bd'))
 THEN RAISE EXCEPTION '117 capture function body differs from both reviewed line endings'; END IF;
 IF NOT EXISTS (SELECT FROM pg_proc WHERE oid='dojo.xp_link_save_v1(uuid,jsonb,text)'::regprocedure
   AND proowner=current_user::regrole AND NOT prosecdef
   AND proconfig=ARRAY['search_path=pg_catalog, pg_temp'] AND proacl IS NOT NULL
   AND NOT EXISTS (SELECT FROM aclexplode(proacl) a WHERE a.grantee<>proowner))
 THEN RAISE EXCEPTION '117 capture owner, execution mode, search path or ACL mismatch'; END IF;
 IF EXISTS(SELECT FROM dojo.xp_link_receipt) OR (NOT EXISTS(SELECT FROM pg_constraint WHERE conrelid='dojo.xp_lot'::regclass AND conname='xp_exact_origin') OR to_regclass('dojo.xp_batch_day') IS NULL)
 THEN RAISE EXCEPTION '117 unexpected capture receipts or missing domain prerequisites'; END IF;
END $verify$;
COMMIT;
