-- WU-1643. Owner only. Development first, separately approved production second.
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
 OR NOT EXISTS (SELECT FROM dojo.schema_migration WHERE filename='110_cardattack_runtime_enrollment.sql'
   AND checksum='ad03f20faa6018750f7c7d8cc1c58d8cd1114c2f3cee8dc3719ff252ac9f30e2' AND checksum_algorithm='sha256' AND status='applied' AND applied_at IS NOT NULL AND error_message IS NULL)
 OR EXISTS (SELECT FROM dojo.schema_migration WHERE filename LIKE '110#_%' ESCAPE '#' AND filename<>'110_cardattack_runtime_enrollment.sql')
 THEN RAISE EXCEPTION 'Wrong target, owner or predecessor'; END IF;
END $target$;
DO $history$ BEGIN
 IF EXISTS (SELECT FROM dojo.schema_migration WHERE filename LIKE '111#_%' ESCAPE '#')
 THEN RAISE EXCEPTION 'Migration number already recorded'; END IF;
END $history$;

-- No privileges for runtime principals until reviewed domain operations exist.
CREATE TABLE dojo.xp_collection (
 code text PRIMARY KEY CHECK (code ~ '^[a-z][a-z-]*$'),
 label text NOT NULL, singular_label text NOT NULL, route text NOT NULL UNIQUE,
 sort_order integer NOT NULL, legacy_type integer UNIQUE
);
INSERT INTO dojo.xp_collection
 SELECT slug,label,singular_label,collection_path,sort_order,id FROM dojo.review_type;
INSERT INTO dojo.xp_collection(code,label,singular_label,route,sort_order) VALUES
 ('lcs','Card shops','Card shop','/cardattack/lcs',40),
 ('usps','Post offices','Post office','/unclejimmy/cute-stamps',50),
 ('bricks','Builds','Build','/unclejimmy/bricks',60),
 ('trade','Trades','Trade','/cardattack/tcdb-trades',70),
 ('sets','Sets','Set','/cardattack/set-collector',80),
 ('crates','Recordings','Recording','/theabbott/crates',90);

CREATE TABLE dojo.xp_subject (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 kind text NOT NULL REFERENCES dojo.xp_collection,
 canonical text NOT NULL CHECK (btrim(canonical)<>''),
 display_name text, url text, public boolean NOT NULL DEFAULT false,
 retired_at timestamptz, UNIQUE(kind,canonical), UNIQUE(id,kind)
);
CREATE TABLE dojo.xp_alias (
 kind text NOT NULL, namespace text NOT NULL, token text NOT NULL CHECK (btrim(token)<>''),
 subject uuid NOT NULL, evidence text NOT NULL,
 PRIMARY KEY(kind,namespace,token), FOREIGN KEY(subject,kind) REFERENCES dojo.xp_subject(id,kind)
);
CREATE INDEX xp_alias_reverse ON dojo.xp_alias(subject);
CREATE TABLE dojo.xp_subject_tag (
 subject uuid REFERENCES dojo.xp_subject, tag_id integer REFERENCES dojo.tags,
 PRIMARY KEY(subject,tag_id)
);
CREATE INDEX xp_tag_reverse ON dojo.xp_subject_tag(tag_id,subject);

CREATE TABLE dojo.xp_event (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), subject uuid NOT NULL, kind text NOT NULL,
 occurred_on date NOT NULL CHECK (isfinite(occurred_on)), stop integer NOT NULL DEFAULT 1 CHECK (stop>0),
 logged_at timestamptz NOT NULL DEFAULT transaction_timestamp(), actor text NOT NULL,
 public boolean NOT NULL DEFAULT false, withdrawn_at timestamptz,
 source_table text, source_id bigint, CHECK ((source_table IS NULL)=(source_id IS NULL)),
 UNIQUE(source_table,source_id), UNIQUE(subject,occurred_on,stop),
 UNIQUE(id,kind), UNIQUE(id,subject,kind), UNIQUE(id,subject,kind,occurred_on),
 FOREIGN KEY(subject,kind) REFERENCES dojo.xp_subject(id,kind)
);
CREATE INDEX xp_timeline ON dojo.xp_event(kind,occurred_on DESC,id);
CREATE TABLE dojo.xp_reviewer (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), identity_kind text NOT NULL CHECK(identity_kind IN ('owner','guest','unknown')),
 label text, person bigint REFERENCES dojo.homie, consent boolean NOT NULL DEFAULT false,
 CHECK (NOT consent OR identity_kind<>'unknown')
);
CREATE UNIQUE INDEX xp_owner ON dojo.xp_reviewer(identity_kind) WHERE identity_kind='owner';
CREATE TABLE dojo.xp_opinion (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), subject uuid NOT NULL, kind text NOT NULL,
 event uuid, reviewer uuid NOT NULL REFERENCES dojo.xp_reviewer,
 recorded_at timestamptz NOT NULL DEFAULT now(), UNIQUE(id,kind),
 FOREIGN KEY(subject,kind) REFERENCES dojo.xp_subject(id,kind),
 FOREIGN KEY(event,subject,kind) REFERENCES dojo.xp_event(id,subject,kind)
);
CREATE INDEX xp_reviewer_history ON dojo.xp_opinion(subject,reviewer,recorded_at DESC);
CREATE INDEX xp_event_opinions ON dojo.xp_opinion(event) WHERE event IS NOT NULL;
CREATE TABLE dojo.xp_revision (
 opinion uuid NOT NULL, kind text NOT NULL, revision integer NOT NULL CHECK(revision>0),
 previous integer GENERATED ALWAYS AS (CASE WHEN revision>1 THEN revision-1 END) STORED,
 effective_on date NOT NULL CHECK(isfinite(effective_on)), entered_at timestamptz NOT NULL DEFAULT now(),
 actor text NOT NULL, reason text, public boolean NOT NULL DEFAULT false, withdrawn boolean NOT NULL DEFAULT false,
 score numeric CHECK(score BETWEEN 1 AND 10), raw_score text,
 verdict text CHECK(verdict IN ('negative','neutral','positive')), assessment text,
 PRIMARY KEY(opinion,revision), UNIQUE(opinion,revision,kind),
 FOREIGN KEY(opinion,kind) REFERENCES dojo.xp_opinion(id,kind),
 FOREIGN KEY(opinion,previous) REFERENCES dojo.xp_revision(opinion,revision),
 CHECK(revision=1 OR nullif(btrim(reason),'') IS NOT NULL),
 CHECK(withdrawn OR score IS NOT NULL OR verdict IS NOT NULL OR nullif(btrim(assessment),'') IS NOT NULL OR answer_code IS NOT NULL),
 answer_code text, answer_version integer, CHECK((answer_code IS NULL)=(answer_version IS NULL))
);
CREATE INDEX xp_effective ON dojo.xp_revision(kind,effective_on DESC,opinion,revision DESC);
CREATE TABLE dojo.xp_criterion (
 kind text REFERENCES dojo.xp_collection, code text, version integer CHECK(version>0),
 label text NOT NULL, unit text NOT NULL, valid_from date NOT NULL, valid_until date,
 CHECK(valid_until IS NULL OR valid_until>valid_from), PRIMARY KEY(kind,code,version)
);
CREATE UNIQUE INDEX xp_active_criterion ON dojo.xp_criterion(kind,code) WHERE valid_until IS NULL;
CREATE TABLE dojo.xp_answer (
 opinion uuid, revision integer, kind text NOT NULL, code text, version integer,
 value text NOT NULL CHECK(value IN ('negative','neutral','positive','unknown')),
 PRIMARY KEY(opinion,revision,kind,code,version), UNIQUE(opinion,revision,code),
 FOREIGN KEY(opinion,revision,kind) REFERENCES dojo.xp_revision(opinion,revision,kind),
 FOREIGN KEY(kind,code,version) REFERENCES dojo.xp_criterion
);
ALTER TABLE dojo.xp_revision ADD CONSTRAINT xp_required_answer
 FOREIGN KEY(opinion,revision,kind,answer_code,answer_version) REFERENCES dojo.xp_answer DEFERRABLE INITIALLY DEFERRED;
CREATE TABLE dojo.xp_historical_score (
 source_table text, source_id bigint, subject uuid NOT NULL REFERENCES dojo.xp_subject,
 raw_score text, score numeric, attribution text NOT NULL CHECK(attribution IN ('unknown','aggregate','undated')),
 effective_on date, PRIMARY KEY(source_table,source_id),
 CHECK(raw_score IS NOT NULL OR score IS NOT NULL)
);
CREATE INDEX xp_history_subject ON dojo.xp_historical_score(subject);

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
DO $relations$ BEGIN
 IF (SELECT count(*) FROM pg_class WHERE relnamespace='dojo'::regnamespace AND relkind='r'
     AND relname IN ('xp_collection','xp_subject','xp_alias','xp_subject_tag','xp_event','xp_reviewer','xp_opinion','xp_revision','xp_criterion','xp_answer','xp_historical_score')) <> 11
 THEN RAISE EXCEPTION 'Incomplete experience schema'; END IF;
END $relations$;
DO $core$ BEGIN
 IF (SELECT count(*) FROM dojo.xp_collection)<>9 OR EXISTS (
 SELECT FROM unnest(ARRAY['table-schema','golden-age','save-point','lcs','usps','bricks','trade','sets','crates']) k
 WHERE NOT EXISTS(SELECT FROM dojo.xp_collection WHERE code=k))
 OR EXISTS(SELECT slug,label,singular_label,collection_path,sort_order,id FROM dojo.review_type
 EXCEPT SELECT * FROM dojo.xp_collection)
 OR NOT EXISTS(SELECT FROM pg_constraint WHERE conrelid='dojo.xp_revision'::regclass AND conname='xp_required_answer' AND condeferred)
 THEN RAISE EXCEPTION 'Core collection or integrity mismatch'; END IF;
END $core$;
COMMIT;
