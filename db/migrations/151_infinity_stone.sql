-- Development only. No runtime grants or issued gifts.
BEGIN;
SET LOCAL search_path=pg_catalog,pg_temp;
SET LOCAL lock_timeout='3s';
SET LOCAL statement_timeout='30s';
DO $target$
BEGIN
 IF current_database()<>'tullyelly_db' OR current_user<>'tullyelly_admin' OR session_user<>current_user
 OR current_setting('neon.branch_id',true) IS DISTINCT FROM 'br-crimson-fog-ae22ws22'
 THEN RAISE EXCEPTION '151 requires reviewed development target and operator'; END IF;
END $target$;
SELECT pg_advisory_xact_lock(hashtextextended('cipher:schema-migrations',0));
LOCK TABLE dojo.schema_migration IN SHARE ROW EXCLUSIVE MODE;
DO $prior$
BEGIN
 IF NOT EXISTS(SELECT FROM dojo.schema_migration WHERE filename='150_experience_set_delta.sql'
 AND checksum='5d8300f0b64ef6e5e12ab708262e2291d43b1c433951be50acfc52471aaedc32'
 AND checksum_algorithm='sha256' AND status='applied' AND applied_at IS NOT NULL AND error_message IS NULL)
 OR EXISTS(SELECT FROM dojo.schema_migration WHERE left(filename,3)>'151'
 OR (left(filename,3)='150' AND filename<>'150_experience_set_delta.sql'))
 THEN RAISE EXCEPTION 'Reconcile migration sequence first'; END IF;
END $prior$;
DO $collision$ BEGIN
 IF EXISTS(SELECT FROM dojo.schema_migration WHERE filename LIKE '151%')
 THEN RAISE EXCEPTION '151 already occupied'; END IF;
END $collision$;
CREATE TABLE dojo.infinity_stone (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 code text NOT NULL UNIQUE DEFAULT replace(gen_random_uuid()::text,'-','') CHECK(code ~ '^[a-f0-9]{32}$'),
 serial text NOT NULL UNIQUE CHECK(btrim(serial)<>''),
 title text NOT NULL CHECK(btrim(title)<>''),
 recipient_tag_id integer REFERENCES dojo.tags(id),
 recipient_label text,
 image_path text,
 image_alt text,
 dedication text NOT NULL,
 occasion text NOT NULL,
 gift_date date NOT NULL,
 release_id bigint REFERENCES dojo.shaolin_scrolls(id),
 collection text NOT NULL,
 finish text NOT NULL,
 target_kind text NOT NULL,
 target_ref jsonb NOT NULL,
 status text NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','unlisted','public','retired')),
 featured boolean NOT NULL DEFAULT false CHECK(NOT featured OR status='public'),
 issued_at timestamptz,
 actor uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 repair_history jsonb NOT NULL DEFAULT '[]',
 CHECK((status='draft')=(issued_at IS NULL)),
 CHECK((image_path IS NULL AND image_alt IS NULL) OR
   (image_path IS NOT NULL AND image_path ~ '^/images/optimus/[a-zA-Z0-9_-]+(/[a-zA-Z0-9_-]+)*[.](webp|png|jpg|jpeg|avif)$'
    AND image_alt IS NOT NULL AND btrim(image_alt)<>'')),
 CONSTRAINT typed_target CHECK((jsonb_typeof(target_ref)='object' AND
   CASE target_kind
    WHEN 'section' THEN target_ref - 'key'='{}' AND jsonb_typeof(target_ref->'key')='string'
      AND target_ref->>'key' ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
    WHEN 'trade' THEN target_ref - 'id'='{}' AND jsonb_typeof(target_ref->'id')='string'
      AND target_ref->>'id' ~ '^[1-9][0-9]*$'
    WHEN 'lost' THEN target_ref - 'thread' - 'act'='{}' AND target_ref->>'thread' IN ('play','whole')
      AND jsonb_typeof(target_ref->'act')='string' AND target_ref->>'act'<>''
    WHEN 'page' THEN target_ref - 'path'='{}' AND jsonb_typeof(target_ref->'path')='string'
      AND target_ref->>'path' ~ '^/[a-z0-9-]+(/[a-z0-9-]+)*$'
      AND target_ref->>'path' !~ '^/(s|api|login|admin|drafts?|private|mark2/admin|cardattack/tcdb-trades)(/|$)'
    ELSE false END) IS TRUE)
);
REVOKE ALL ON dojo.infinity_stone FROM PUBLIC;
REVOKE ALL ON SEQUENCE dojo.infinity_stone_id_seq FROM PUBLIC;

CREATE FUNCTION dojo.guard_infinity_stone() RETURNS trigger
LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp AS $guard$
DECLARE reason text;
BEGIN
 IF TG_OP='DELETE' OR TG_OP='TRUNCATE' THEN RAISE EXCEPTION 'Stone addresses are permanent'; END IF;
 IF TG_OP='INSERT' THEN
   IF NEW.status<>'draft' OR NEW.repair_history<>'[]' THEN RAISE EXCEPTION 'Start with a draft'; END IF;
   RETURN NEW;
 END IF;
 IF OLD.status='retired' OR (NEW.id,NEW.code,NEW.serial,NEW.created_at) IS DISTINCT FROM
 (OLD.id,OLD.code,OLD.serial,OLD.created_at) THEN RAISE EXCEPTION 'Reserved Stone identity'; END IF;
 IF OLD.status='draft' AND NEW.status='retired' THEN RAISE EXCEPTION 'Cannot retire an unissued gift'; END IF;
 IF OLD.status<>'draft' AND (NEW.status='draft' OR
  (to_jsonb(NEW)-ARRAY['status','featured','actor','updated_at','repair_history']) IS DISTINCT FROM
  (to_jsonb(OLD)-ARRAY['status','featured','actor','updated_at','repair_history']))
 THEN RAISE EXCEPTION 'Issued gift and destination identity are immutable'; END IF;
 -- Repairs restore resolution of the same key in its owning system.
 IF NEW.repair_history IS DISTINCT FROM OLD.repair_history THEN
   reason:=NEW.repair_history->-1->>'review';
   IF OLD.status='draft' OR coalesce(btrim(reason),'')='' OR
      NEW.repair_history IS DISTINCT FROM (OLD.repair_history || jsonb_build_array(jsonb_build_object('review',reason)))
   THEN RAISE EXCEPTION 'Append a single reviewed repair'; END IF;
   NEW.repair_history:=OLD.repair_history || jsonb_build_array(jsonb_build_object(
     'review',reason,'actor',NEW.actor,'at',statement_timestamp()));
 END IF;
 NEW.updated_at:=statement_timestamp();
 RETURN NEW;
END $guard$;
REVOKE ALL ON FUNCTION dojo.guard_infinity_stone() FROM PUBLIC;
CREATE TRIGGER stone_guard BEFORE INSERT OR UPDATE OR DELETE ON dojo.infinity_stone
 FOR EACH ROW EXECUTE FUNCTION dojo.guard_infinity_stone();
CREATE TRIGGER stone_truncate BEFORE TRUNCATE ON dojo.infinity_stone
 FOR EACH STATEMENT EXECUTE FUNCTION dojo.guard_infinity_stone();
LOCK TABLE dojo.infinity_stone IN SHARE MODE;
DO $effects$
DECLARE t oid:='dojo.infinity_stone'::regclass;
 f oid:='dojo.guard_infinity_stone()'::regprocedure;
BEGIN
 IF EXISTS(SELECT FROM dojo.infinity_stone)
 OR (SELECT count(*) FROM pg_constraint WHERE conrelid=t AND contype IN ('p','u','f') AND convalidated)<>5
 OR NOT EXISTS(SELECT FROM pg_constraint WHERE conrelid=t AND conname='typed_target' AND convalidated)
 OR (SELECT count(*) FROM pg_index WHERE indrelid=t AND indisunique AND indisvalid)<>3
 OR (SELECT count(*) FROM pg_trigger WHERE tgrelid=t AND tgfoid=f AND tgenabled='O'
     AND tgname IN ('stone_guard','stone_truncate'))<>2
 OR (SELECT prosrc FROM pg_proc WHERE oid=f) IS DISTINCT FROM $expected$
DECLARE reason text;
BEGIN
 IF TG_OP='DELETE' OR TG_OP='TRUNCATE' THEN RAISE EXCEPTION 'Stone addresses are permanent'; END IF;
 IF TG_OP='INSERT' THEN
   IF NEW.status<>'draft' OR NEW.repair_history<>'[]' THEN RAISE EXCEPTION 'Start with a draft'; END IF;
   RETURN NEW;
 END IF;
 IF OLD.status='retired' OR (NEW.id,NEW.code,NEW.serial,NEW.created_at) IS DISTINCT FROM
 (OLD.id,OLD.code,OLD.serial,OLD.created_at) THEN RAISE EXCEPTION 'Reserved Stone identity'; END IF;
 IF OLD.status='draft' AND NEW.status='retired' THEN RAISE EXCEPTION 'Cannot retire an unissued gift'; END IF;
 IF OLD.status<>'draft' AND (NEW.status='draft' OR
  (to_jsonb(NEW)-ARRAY['status','featured','actor','updated_at','repair_history']) IS DISTINCT FROM
  (to_jsonb(OLD)-ARRAY['status','featured','actor','updated_at','repair_history']))
 THEN RAISE EXCEPTION 'Issued gift and destination identity are immutable'; END IF;
 -- Repairs restore resolution of the same key in its owning system.
 IF NEW.repair_history IS DISTINCT FROM OLD.repair_history THEN
   reason:=NEW.repair_history->-1->>'review';
   IF OLD.status='draft' OR coalesce(btrim(reason),'')='' OR
      NEW.repair_history IS DISTINCT FROM (OLD.repair_history || jsonb_build_array(jsonb_build_object('review',reason)))
   THEN RAISE EXCEPTION 'Append a single reviewed repair'; END IF;
   NEW.repair_history:=OLD.repair_history || jsonb_build_array(jsonb_build_object(
     'review',reason,'actor',NEW.actor,'at',statement_timestamp()));
 END IF;
 NEW.updated_at:=statement_timestamp();
 RETURN NEW;
END $expected$
 OR EXISTS(SELECT FROM pg_class c, LATERAL aclexplode(coalesce(c.relacl,acldefault(
   CASE WHEN c.relkind='S' THEN 's'::"char" ELSE 'r'::"char" END,c.relowner))) a
   WHERE c.oid IN(t,'dojo.infinity_stone_id_seq'::regclass)
   AND (c.relowner<>current_user::regrole OR a.grantee<>c.relowner))
 OR EXISTS(SELECT FROM pg_proc p,LATERAL aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a
   WHERE p.oid=f AND (p.prosecdef OR p.proowner<>current_user::regrole OR a.grantee<>p.proowner))
 OR EXISTS(SELECT FROM pg_attribute WHERE attrelid=t AND attacl IS NOT NULL)
 THEN RAISE EXCEPTION 'Unexpected Stone schema, data or privileges'; END IF;
END $effects$;
COMMIT;
