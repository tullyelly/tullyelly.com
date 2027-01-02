-- WU-1656. Owner only. No runtime role, activation or grants.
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
 OR NOT EXISTS (SELECT FROM dojo.schema_migration WHERE filename='118_xp_meal_save_v1.sql'
   AND checksum='8e804390bcb1f4f1dedf06235f721407ed9ca8115637a16094aedbdde636a2f1' AND checksum_algorithm='sha256' AND status='applied' AND applied_at IS NOT NULL AND error_message IS NULL)
 OR EXISTS (SELECT FROM dojo.schema_migration WHERE filename LIKE '118#_%' ESCAPE '#' AND filename<>'118_xp_meal_save_v1.sql')
 THEN RAISE EXCEPTION 'Wrong target, owner or predecessor'; END IF;
END $target$;
DO $history$ BEGIN
 IF EXISTS (SELECT FROM dojo.schema_migration WHERE filename LIKE '119#_%' ESCAPE '#') THEN RAISE EXCEPTION 'Already recorded'; END IF;
END $history$;
CREATE TABLE dojo.xp_antique_receipt (
 request_id uuid PRIMARY KEY, digest bytea NOT NULL, response jsonb NOT NULL,
 recorded_at timestamptz NOT NULL DEFAULT now(), caller name NOT NULL DEFAULT session_user
);
INSERT INTO dojo.xp_criterion(kind,code,version,label,unit,valid_from)
SELECT 'golden-age',code,1,label,'assessment',date '0001-01-01' FROM (VALUES
 ('digging','Digging'),('variety','Variety'),('atmosphere','Atmosphere'),('value','Value')) x(code,label);
ALTER TABLE dojo.xp_shopping ADD COLUMN specialty text, ADD COLUMN purchased boolean;
ALTER TABLE dojo.xp_find ADD COLUMN booth text, ADD COLUMN specialty text,
 ADD COLUMN price numeric(12,2) CHECK(price>=0), ADD COLUMN currency text CHECK(currency ~ '^[A-Z]{3}$'),
 ADD CONSTRAINT xp_find_money CHECK((price IS NULL)=(currency IS NULL));
CREATE TABLE dojo.xp_booth(
 visit uuid REFERENCES dojo.xp_shopping, label text CHECK(btrim(label)<>''), PRIMARY KEY(visit,label)
);
ALTER TABLE dojo.xp_find ADD CONSTRAINT xp_find_booth FOREIGN KEY(visit,booth) REFERENCES dojo.xp_booth;
CREATE TABLE dojo.xp_find_link(
 visit uuid NOT NULL, line integer NOT NULL, linked_on date NOT NULL CHECK(isfinite(linked_on)),
 related uuid REFERENCES dojo.xp_event, gallery text CHECK(gallery LIKE '/images/%' AND position('..' in gallery)=0),
 FOREIGN KEY(visit,line) REFERENCES dojo.xp_find(visit,line),
 CHECK(num_nonnulls(related,gallery)=1 AND related IS DISTINCT FROM visit),
 UNIQUE NULLS NOT DISTINCT(visit,line,related,gallery)
);
CREATE INDEX xp_find_related ON dojo.xp_find_link(related) WHERE related IS NOT NULL;
CREATE FUNCTION dojo.xp_antique_save_v1(p_id uuid,p jsonb,p_hash text) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,pg_temp AS $save$
DECLARE prior dojo.xp_antique_receipt%ROWTYPE; result jsonb; eid uuid; sid uuid; d date; ord integer; lot_id bigint; first_code text; opinion_id uuid;
BEGIN
 IF p_id IS NULL OR jsonb_typeof(p) IS DISTINCT FROM 'object' OR p_hash IS NULL OR p_hash !~ '^[0-9a-f]{64}$' THEN RAISE EXCEPTION 'Invalid envelope'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('xp_antique_save_v1:'||p_id,0));
 SELECT * INTO prior FROM dojo.xp_antique_receipt WHERE request_id=p_id;
 IF FOUND THEN
   IF prior.digest<>sha256(convert_to(p::text,'UTF8')) OR prior.response->>'fingerprint'<>p_hash THEN RAISE EXCEPTION 'Request conflict'; END IF;
   RETURN prior.response;
 END IF;
 d:=(p->>'on')::date;
 IF d IS NULL OR NOT isfinite(d) OR d>(now() AT TIME ZONE 'America/Chicago')::date THEN RAISE EXCEPTION 'Invalid date'; END IF;
 IF p->>'action'='link' THEN
  eid:=(p->>'visit')::uuid;
  PERFORM 1 FROM dojo.xp_shopping v JOIN dojo.xp_event e ON e.id=v.event
   JOIN dojo.xp_find f ON f.visit=v.event WHERE v.event=eid AND e.withdrawn_at IS NULL
   AND v.subject=(p->>'subject')::uuid AND f.line=(p->>'line')::integer AND v.day<=d FOR UPDATE OF f;
  IF NOT FOUND THEN RAISE EXCEPTION 'Check original visit and find'; END IF;
  IF p ? 'related' THEN
   PERFORM 1 FROM dojo.xp_event WHERE id=(p->>'related')::uuid AND withdrawn_at IS NULL FOR SHARE;
   IF NOT FOUND THEN RAISE EXCEPTION 'Check related entry'; END IF;
  END IF;
  INSERT INTO dojo.xp_find_link(visit,line,linked_on,related,gallery)
  VALUES(eid,(p->>'line')::integer,d,(p->>'related')::uuid,p->>'gallery');
 ELSIF p->>'action'='visit' THEN
 sid:=(p->>'subject')::uuid;
 PERFORM 1 FROM dojo.xp_subject WHERE id=sid AND retired_at IS NULL AND kind='golden-age' FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Unknown subject'; END IF;
 SELECT coalesce(max(stop),0)+1 INTO ord FROM dojo.xp_event WHERE subject=sid AND occurred_on=d;
 IF (p->>'stop')::integer IS DISTINCT FROM ord THEN RAISE EXCEPTION 'Check repeat or stale stop'; END IF;
 INSERT INTO dojo.xp_event(subject,kind,occurred_on,stop,actor) VALUES(sid,'golden-age',d,ord,'owner') RETURNING id INTO eid;
 INSERT INTO dojo.xp_shopping(event,subject,day,specialty,purchased)
 VALUES(eid,sid,d,p->>'specialty',(p->>'purchased')::boolean);
 IF (p->>'purchased')::boolean IS FALSE AND EXISTS(SELECT FROM jsonb_array_elements(p->'finds') x WHERE (x->>'acquired')::boolean)
 THEN RAISE EXCEPTION 'Conflicting purchase statement'; END IF;
 INSERT INTO dojo.xp_booth(visit,label)
 SELECT eid,value FROM jsonb_array_elements_text(p->'booths')
 UNION SELECT eid,item->>'booth' FROM jsonb_array_elements(p->'finds') item WHERE item ? 'booth';
 INSERT INTO dojo.xp_find(visit,line,title,issue,condition,acquired,booth,specialty,price,currency)
 SELECT eid,n::integer,item->>'title',item->>'issue',item->>'condition',(item->>'acquired')::boolean,
 item->>'booth',item->>'specialty',(item->>'price')::numeric,item->>'currency'
 FROM jsonb_array_elements(p->'finds') WITH ORDINALITY AS finds(item,n);
 SELECT min(key) INTO first_code FROM jsonb_each_text(p->'answers');
 IF first_code IS NOT NULL OR p ? 'score' OR p ? 'verdict' THEN
  INSERT INTO dojo.xp_opinion(subject,kind,event,reviewer) VALUES(sid,'golden-age',eid,(SELECT id FROM dojo.xp_reviewer WHERE identity_kind='owner')) RETURNING id INTO opinion_id;
  INSERT INTO dojo.xp_revision(opinion,kind,revision,effective_on,actor,score,verdict,answer_code,answer_version)
  VALUES(opinion_id,'golden-age',1,d,'owner',(p->>'score')::numeric,p->>'verdict',first_code,CASE WHEN first_code IS NOT NULL THEN 1 END);
  INSERT INTO dojo.xp_answer SELECT opinion_id,1,'golden-age',key,1,value FROM jsonb_each_text(p->'answers');
 END IF;
 ELSE RAISE EXCEPTION 'Unknown Golden Age action'; END IF;
 result:=jsonb_build_object('ok',true,'outcome','saved','requestId',p_id,'fingerprint',p_hash,'id',eid,'on',d,'lot',lot_id::text);
 INSERT INTO dojo.xp_antique_receipt(request_id,digest,response) VALUES(p_id,sha256(convert_to(p::text,'UTF8')),result);
 RETURN result;
END;$save$;
REVOKE ALL ON FUNCTION dojo.xp_antique_save_v1(uuid,jsonb,text) FROM PUBLIC;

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
 IF NOT EXISTS (SELECT FROM pg_proc WHERE oid='dojo.xp_antique_save_v1(uuid,jsonb,text)'::regprocedure
   AND encode(sha256(convert_to(prosrc,'UTF8')),'hex') IN (
    '0c7f1b03a0081f75194b8af755e76889abd54f023393622f029f78861271cc05',
    'd104154d2df9f3224935c901ba7b8bc1070d6ed264f0e0e841175090b10f0516'))
 THEN RAISE EXCEPTION '119 capture function body differs from both reviewed line endings'; END IF;
 IF NOT EXISTS (SELECT FROM pg_proc WHERE oid='dojo.xp_antique_save_v1(uuid,jsonb,text)'::regprocedure
   AND proowner=current_user::regrole AND NOT prosecdef
   AND proconfig=ARRAY['search_path=pg_catalog, pg_temp'] AND proacl IS NOT NULL
   AND NOT EXISTS (SELECT FROM aclexplode(proacl) a WHERE a.grantee<>proowner))
 THEN RAISE EXCEPTION '119 capture owner, execution mode, search path or ACL mismatch'; END IF;
 IF EXISTS(SELECT FROM dojo.xp_antique_receipt) OR (to_regclass('dojo.xp_booth') IS NULL OR to_regclass('dojo.xp_find_link') IS NULL OR to_regclass('dojo.xp_find_related') IS NULL OR (SELECT count(*) FROM dojo.xp_reviewer WHERE identity_kind='owner')<>1 OR (SELECT count(*) FROM dojo.xp_criterion WHERE kind='golden-age' AND version=1)<>4)
 THEN RAISE EXCEPTION '119 unexpected capture receipts or missing domain prerequisites'; END IF;
END $verify$;
COMMIT;
