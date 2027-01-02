-- WU-1655. Owner only. No runtime role, activation or grants.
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
 OR NOT EXISTS (SELECT FROM dojo.schema_migration WHERE filename='117_xp_link_save_v1.sql'
   AND checksum='24cd60bb7419a8439e1490b04ba6fffb8d89b7b6254bb5c17b27cee35c1804f5' AND checksum_algorithm='sha256' AND status='applied' AND applied_at IS NOT NULL AND error_message IS NULL)
 OR EXISTS (SELECT FROM dojo.schema_migration WHERE filename LIKE '117#_%' ESCAPE '#' AND filename<>'117_xp_link_save_v1.sql')
 THEN RAISE EXCEPTION 'Wrong target, owner or predecessor'; END IF;
END $target$;
DO $history$ BEGIN
 IF EXISTS (SELECT FROM dojo.schema_migration WHERE filename LIKE '118#_%' ESCAPE '#') THEN RAISE EXCEPTION 'Already recorded'; END IF;
END $history$;
CREATE TABLE dojo.xp_meal_receipt (
 request_id uuid PRIMARY KEY, digest bytea NOT NULL, response jsonb NOT NULL,
 recorded_at timestamptz NOT NULL DEFAULT now(), caller name NOT NULL DEFAULT session_user
);
INSERT INTO dojo.xp_criterion(kind,code,version,label,unit,valid_from)
SELECT 'table-schema',code,1,label,'assessment',date '0001-01-01' FROM (VALUES
 ('menu','Menu'),('atmosphere','Atmosphere'),('service','Service'),('cuisine','Cuisine'),('value','Worth the Cost')) x(code,label);
ALTER TABLE dojo.xp_meal ADD COLUMN cuisine_style text, ADD COLUMN price_range text, ADD COLUMN occasion text;
ALTER TABLE dojo.xp_dish ADD COLUMN order_again boolean;
CREATE TABLE dojo.xp_meal_photo(
 meal uuid REFERENCES dojo.xp_meal, asset text CHECK(asset LIKE '/images/%' AND position('..' in asset)=0),
 PRIMARY KEY(meal,asset)
);
CREATE TABLE dojo.xp_diner(
 meal uuid REFERENCES dojo.xp_meal, reviewer uuid REFERENCES dojo.xp_reviewer,
 PRIMARY KEY(meal,reviewer)
);
CREATE FUNCTION dojo.xp_meal_save_v1(p_id uuid,p jsonb,p_hash text) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,pg_temp AS $save$
DECLARE prior dojo.xp_meal_receipt%ROWTYPE; result jsonb; eid uuid; sid uuid; d date; ord integer; lot_id bigint; diner jsonb; rid uuid; oid_saved uuid; first_code text;
BEGIN
 IF p_id IS NULL OR jsonb_typeof(p) IS DISTINCT FROM 'object' OR p_hash IS NULL OR p_hash !~ '^[0-9a-f]{64}$' THEN RAISE EXCEPTION 'Invalid envelope'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('xp_meal_save_v1:'||p_id,0));
 SELECT * INTO prior FROM dojo.xp_meal_receipt WHERE request_id=p_id;
 IF FOUND THEN
   IF prior.digest<>sha256(convert_to(p::text,'UTF8')) OR prior.response->>'fingerprint'<>p_hash THEN RAISE EXCEPTION 'Request conflict'; END IF;
   RETURN prior.response;
 END IF;
 d:=(p->>'on')::date;
 IF d IS NULL OR NOT isfinite(d) OR d>(now() AT TIME ZONE 'America/Chicago')::date THEN RAISE EXCEPTION 'Invalid date'; END IF;
 sid:=(p->>'subject')::uuid;
 PERFORM 1 FROM dojo.xp_subject WHERE id=sid AND retired_at IS NULL AND kind='table-schema' FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Unknown subject'; END IF;
 SELECT coalesce(max(stop),0)+1 INTO ord FROM dojo.xp_event WHERE subject=sid AND occurred_on=d;
 IF (p->>'stop')::integer IS DISTINCT FROM ord THEN RAISE EXCEPTION 'Check repeat or stale stop'; END IF;
 INSERT INTO dojo.xp_event(subject,kind,occurred_on,stop,actor) VALUES(sid,'table-schema',d,ord,'owner') RETURNING id INTO eid;
 INSERT INTO dojo.xp_meal(event,subject,day,meal_type,cuisine_style,price_range,occasion)
 VALUES(eid,sid,d,p->>'meal',p->>'style',p->>'priceRange',p->>'occasion');
 INSERT INTO dojo.xp_dish(meal,line,dish,order_again)
 SELECT eid,n::integer,item->>'name',(item->>'orderAgain')::boolean
 FROM jsonb_array_elements(p->'dishes') WITH ORDINALITY AS dishes(item,n);
 INSERT INTO dojo.xp_meal_photo SELECT eid,value FROM jsonb_array_elements_text(p->'photos');
 FOR diner IN SELECT value FROM jsonb_array_elements(p->'diners') LOOP
  IF diner->>'who'='owner' THEN
   SELECT id INTO STRICT rid FROM dojo.xp_reviewer WHERE identity_kind='owner';
  ELSIF diner->>'who'='guest' THEN
   rid:=(diner->>'id')::uuid;
   IF diner->>'newLabel' IS NOT NULL THEN
    INSERT INTO dojo.xp_reviewer(id,identity_kind,label) VALUES(rid,'guest',diner->>'newLabel');
   END IF;
   PERFORM 1 FROM dojo.xp_reviewer WHERE id=rid AND identity_kind='guest';
   IF NOT FOUND THEN RAISE EXCEPTION 'Unresolved guest'; END IF;
  ELSE RAISE EXCEPTION 'Invalid reviewer'; END IF;
  INSERT INTO dojo.xp_diner VALUES(eid,rid);
  SELECT min(key) INTO first_code FROM jsonb_each_text(diner->'answers');
  IF first_code IS NOT NULL OR diner ? 'score' OR diner ? 'verdict' THEN
   INSERT INTO dojo.xp_opinion(subject,kind,event,reviewer) VALUES(sid,'table-schema',eid,rid) RETURNING id INTO oid_saved;
   INSERT INTO dojo.xp_revision(opinion,kind,revision,effective_on,actor,score,verdict,answer_code,answer_version)
   VALUES(oid_saved,'table-schema',1,d,'owner',(diner->>'score')::numeric,diner->>'verdict',first_code,CASE WHEN first_code IS NOT NULL THEN 1 END);
   INSERT INTO dojo.xp_answer SELECT oid_saved,1,'table-schema',key,1,value FROM jsonb_each_text(diner->'answers');
  END IF;
 END LOOP;
 result:=jsonb_build_object('ok',true,'outcome','saved','requestId',p_id,'fingerprint',p_hash,'id',eid,'on',d,'lot',lot_id::text);
 INSERT INTO dojo.xp_meal_receipt(request_id,digest,response) VALUES(p_id,sha256(convert_to(p::text,'UTF8')),result);
 RETURN result;
END;$save$;
REVOKE ALL ON FUNCTION dojo.xp_meal_save_v1(uuid,jsonb,text) FROM PUBLIC;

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
 IF NOT EXISTS (SELECT FROM pg_proc WHERE oid='dojo.xp_meal_save_v1(uuid,jsonb,text)'::regprocedure
   AND encode(sha256(convert_to(prosrc,'UTF8')),'hex') IN (
    '1fce9df2fd574765e9375ac733a8da078d8c39ced36e9f1067b8c438e3669654',
    '8d24882d720001e2c6b3a9dd0bc8d27da652f286fc2585b158a560587bbca98b'))
 THEN RAISE EXCEPTION '118 capture function body differs from both reviewed line endings'; END IF;
 IF NOT EXISTS (SELECT FROM pg_proc WHERE oid='dojo.xp_meal_save_v1(uuid,jsonb,text)'::regprocedure
   AND proowner=current_user::regrole AND NOT prosecdef
   AND proconfig=ARRAY['search_path=pg_catalog, pg_temp'] AND proacl IS NOT NULL
   AND NOT EXISTS (SELECT FROM aclexplode(proacl) a WHERE a.grantee<>proowner))
 THEN RAISE EXCEPTION '118 capture owner, execution mode, search path or ACL mismatch'; END IF;
 IF EXISTS(SELECT FROM dojo.xp_meal_receipt) OR (to_regclass('dojo.xp_diner') IS NULL OR to_regclass('dojo.xp_meal_photo') IS NULL OR (SELECT count(*) FROM dojo.xp_reviewer WHERE identity_kind='owner')<>1 OR (SELECT count(*) FROM dojo.xp_criterion WHERE kind='table-schema' AND version=1)<>5)
 THEN RAISE EXCEPTION '118 unexpected capture receipts or missing domain prerequisites'; END IF;
END $verify$;
COMMIT;
