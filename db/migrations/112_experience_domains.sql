-- WU-1644. Owner only. Development first, separately approved production second.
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
 OR NOT EXISTS (SELECT FROM dojo.schema_migration WHERE filename='111_experience_core.sql'
   AND checksum='7305d692c894a5d6ba23a9b83cc502218c31fa06b5c1c35a9d83821962124b0b' AND checksum_algorithm='sha256' AND status='applied' AND applied_at IS NOT NULL AND error_message IS NULL)
 OR EXISTS (SELECT FROM dojo.schema_migration WHERE filename LIKE '111#_%' ESCAPE '#' AND filename<>'111_experience_core.sql')
 THEN RAISE EXCEPTION 'Wrong target, owner or predecessor'; END IF;
END $target$;
DO $history$ BEGIN
 IF EXISTS (SELECT FROM dojo.schema_migration WHERE filename LIKE '112#_%' ESCAPE '#')
 THEN RAISE EXCEPTION 'Migration number already recorded'; END IF;
END $history$;

-- Fixed type keys prevent a domain detail from attaching to an unrelated fact.
CREATE TABLE dojo.xp_shop (
 subject uuid PRIMARY KEY, kind text GENERATED ALWAYS AS ('lcs'::text) STORED,
 legacy_id integer UNIQUE REFERENCES dojo.lcs_header, city text, state text,
 FOREIGN KEY(subject,kind) REFERENCES dojo.xp_subject(id,kind)
);
CREATE TABLE dojo.xp_office (
 subject uuid PRIMARY KEY, kind text GENERATED ALWAYS AS ('usps'::text) STORED,
 legacy_id integer UNIQUE REFERENCES dojo.usps_header, state text NOT NULL, branch_code text,
 FOREIGN KEY(subject,kind) REFERENCES dojo.xp_subject(id,kind)
);
CREATE TABLE dojo.xp_restaurant (
 subject uuid PRIMARY KEY, kind text GENERATED ALWAYS AS ('table-schema'::text) STORED,
 location text,
 FOREIGN KEY(subject,kind) REFERENCES dojo.xp_subject(id,kind)
);
CREATE TABLE dojo.xp_dealer (
 subject uuid PRIMARY KEY, kind text GENERATED ALWAYS AS ('golden-age'::text) STORED,
 location text,
 FOREIGN KEY(subject,kind) REFERENCES dojo.xp_subject(id,kind)
);
CREATE TABLE dojo.xp_game (
 subject uuid PRIMARY KEY, kind text GENERATED ALWAYS AS ('save-point'::text) STORED,
 edition text,
 FOREIGN KEY(subject,kind) REFERENCES dojo.xp_subject(id,kind)
);
CREATE TABLE dojo.xp_recording (
 subject uuid PRIMARY KEY, kind text GENERATED ALWAYS AS ('crates'::text) STORED,
 artist text, release_key text UNIQUE,
 FOREIGN KEY(subject,kind) REFERENCES dojo.xp_subject(id,kind)
);
CREATE TABLE dojo.xp_kit (
 subject uuid PRIMARY KEY, kind text GENERATED ALWAYS AS ('bricks'::text) STORED,
 legacy_id integer UNIQUE REFERENCES dojo.bricks_header, subset text NOT NULL CHECK(subset='lego'), lego_id text NOT NULL, tag text, pieces integer CHECK(pieces>=0), UNIQUE(subset,lego_id),
 FOREIGN KEY(subject,kind) REFERENCES dojo.xp_subject(id,kind)
);
CREATE TABLE dojo.xp_trade (
 subject uuid PRIMARY KEY, kind text GENERATED ALWAYS AS ('trade'::text) STORED,
 trade_pk integer UNIQUE NOT NULL REFERENCES dojo.tcdb_trade,
 FOREIGN KEY(subject,kind) REFERENCES dojo.xp_subject(id,kind)
);
CREATE TABLE dojo.xp_card_set (
 subject uuid PRIMARY KEY, kind text GENERATED ALWAYS AS ('sets'::text) STORED,
 header integer UNIQUE NOT NULL REFERENCES dojo.set_collector_header,
 FOREIGN KEY(subject,kind) REFERENCES dojo.xp_subject(id,kind)
);
CREATE TABLE dojo.xp_run (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), game uuid NOT NULL REFERENCES dojo.xp_game,
 run_key text NOT NULL, UNIQUE(game,run_key), UNIQUE(id,game)
);
CREATE TABLE dojo.xp_visit (
 event uuid PRIMARY KEY, subject uuid NOT NULL REFERENCES dojo.xp_shop, day date NOT NULL,
 kind text GENERATED ALWAYS AS ('lcs'::text) STORED,
 FOREIGN KEY(event,subject,kind,day) REFERENCES dojo.xp_event(id,subject,kind,occurred_on)
);
CREATE TABLE dojo.xp_postal (
 event uuid PRIMARY KEY, subject uuid NOT NULL REFERENCES dojo.xp_office, day date NOT NULL,
 kind text GENERATED ALWAYS AS ('usps'::text) STORED,
 service text, stamps integer CHECK(stamps>=0), private_reference text,
 FOREIGN KEY(event,subject,kind,day) REFERENCES dojo.xp_event(id,subject,kind,occurred_on)
);
CREATE TABLE dojo.xp_meal (
 event uuid PRIMARY KEY, subject uuid NOT NULL REFERENCES dojo.xp_restaurant, day date NOT NULL,
 kind text GENERATED ALWAYS AS ('table-schema'::text) STORED,
 meal_type text,
 FOREIGN KEY(event,subject,kind,day) REFERENCES dojo.xp_event(id,subject,kind,occurred_on)
);
CREATE TABLE dojo.xp_shopping (
 event uuid PRIMARY KEY, subject uuid NOT NULL REFERENCES dojo.xp_dealer, day date NOT NULL,
 kind text GENERATED ALWAYS AS ('golden-age'::text) STORED,
 FOREIGN KEY(event,subject,kind,day) REFERENCES dojo.xp_event(id,subject,kind,occurred_on)
);
CREATE TABLE dojo.xp_play (
 event uuid PRIMARY KEY, subject uuid NOT NULL REFERENCES dojo.xp_game, day date NOT NULL,
 kind text GENERATED ALWAYS AS ('save-point'::text) STORED,
 run uuid, progress text, minutes integer CHECK(minutes>0), FOREIGN KEY(run,subject) REFERENCES dojo.xp_run(id,game),
 FOREIGN KEY(event,subject,kind,day) REFERENCES dojo.xp_event(id,subject,kind,occurred_on)
);
CREATE TABLE dojo.xp_listen (
 event uuid PRIMARY KEY, subject uuid NOT NULL REFERENCES dojo.xp_recording, day date NOT NULL,
 kind text GENERATED ALWAYS AS ('crates'::text) STORED,
 medium text,
 FOREIGN KEY(event,subject,kind,day) REFERENCES dojo.xp_event(id,subject,kind,occurred_on)
);
CREATE TABLE dojo.xp_build (
 event uuid PRIMARY KEY, subject uuid NOT NULL REFERENCES dojo.xp_kit, day date NOT NULL,
 kind text GENERATED ALWAYS AS ('bricks'::text) STORED,
 bags text NOT NULL CHECK(btrim(bags)<>''), UNIQUE(subject,day),
 FOREIGN KEY(event,subject,kind,day) REFERENCES dojo.xp_event(id,subject,kind,occurred_on)
);
CREATE TABLE dojo.xp_milestone (
 event uuid PRIMARY KEY, subject uuid NOT NULL REFERENCES dojo.xp_trade, day date NOT NULL,
 kind text GENERATED ALWAYS AS ('trade'::text) STORED,
 side text NOT NULL CHECK(side IN ('sent','received','archived')), UNIQUE(subject,day,side), UNIQUE(event,side),
 FOREIGN KEY(event,subject,kind,day) REFERENCES dojo.xp_event(id,subject,kind,occurred_on)
);
CREATE TABLE dojo.xp_dish (
 meal uuid REFERENCES dojo.xp_meal, line integer CHECK(line>0), dish text NOT NULL,
 price numeric CHECK(price>=0), currency text CHECK(currency ~ '^[A-Z]{3}$'),
 CHECK((price IS NULL)=(currency IS NULL)), PRIMARY KEY(meal,line)
);
CREATE TABLE dojo.xp_find (
 visit uuid REFERENCES dojo.xp_shopping, line integer CHECK(line>0), title text NOT NULL,
 issue text, condition text, acquired boolean, PRIMARY KEY(visit,line)
);
CREATE TABLE dojo.xp_lot (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 visit uuid REFERENCES dojo.xp_visit, receipt uuid, side text GENERATED ALWAYS AS ('received'::text) STORED,
 FOREIGN KEY(receipt,side) REFERENCES dojo.xp_milestone(event,side),
 CHECK(num_nonnulls(visit,receipt)=1), lot_key text NOT NULL,
 UNIQUE NULLS NOT DISTINCT(visit,receipt,lot_key),
 quantity integer CHECK(quantity>0),
 capacity bigint GENERATED ALWAYS AS (coalesce(quantity::bigint,2147483648)) STORED,
 UNIQUE(id,capacity)
);
CREATE TABLE dojo.xp_batch (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), lot bigint NOT NULL REFERENCES dojo.xp_lot,
 sorted_on date NOT NULL, ordinal integer NOT NULL CHECK(ordinal>0),
 UNIQUE(lot,sorted_on,ordinal), UNIQUE(id,lot)
);
-- Half-open physical card positions, 1 through capacity. No btree_gist extension.
CREATE TABLE dojo.xp_slice (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), batch uuid NOT NULL, lot bigint NOT NULL,
 capacity bigint NOT NULL, positions int8range NOT NULL,
 FOREIGN KEY(batch,lot) REFERENCES dojo.xp_batch(id,lot),
 FOREIGN KEY(lot,capacity) REFERENCES dojo.xp_lot(id,capacity) ON UPDATE CASCADE,
 CHECK(NOT isempty(positions) AND positions <@ int8range(1,capacity+1)),
 EXCLUDE USING gist (int8range(lot,lot,'[]') WITH &&, positions WITH &&),
 UNIQUE(id,batch)
);
CREATE TABLE dojo.xp_lot_event (
 lot bigint REFERENCES dojo.xp_lot, event uuid REFERENCES dojo.xp_event,
 PRIMARY KEY(lot,event)
);
CREATE TABLE dojo.xp_snapshot_trade (
 snapshot integer REFERENCES dojo.set_collector_snapshot, trade integer REFERENCES dojo.tcdb_trade,
 evidence text NOT NULL, PRIMARY KEY(snapshot,trade)
);
CREATE INDEX xp_related_trade ON dojo.xp_snapshot_trade(trade);
CREATE TABLE dojo.xp_document (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), slug text NOT NULL UNIQUE, url text NOT NULL UNIQUE,
 title text NOT NULL, published_on date, source_hash text, authored_at timestamptz,
 status text NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','held','published','withdrawn')),
 CHECK(status<>'published' OR (published_on IS NOT NULL AND source_hash IS NOT NULL))
);
CREATE TABLE dojo.xp_passage (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), document uuid NOT NULL REFERENCES dojo.xp_document,
 ordinal integer CHECK(ordinal>0), section_hash text, start_offset integer, end_offset integer,
 verified boolean NOT NULL DEFAULT false,
 CHECK(NOT verified OR (section_hash IS NOT NULL AND ordinal IS NOT NULL AND start_offset IS NOT NULL
  AND end_offset IS NOT NULL AND start_offset>=0 AND end_offset>start_offset)),
 UNIQUE(document,ordinal) DEFERRABLE, UNIQUE(id,document)
);
CREATE TABLE dojo.xp_fragment (
 document uuid, anchor text, passage uuid NOT NULL, PRIMARY KEY(document,anchor),
 FOREIGN KEY(passage,document) REFERENCES dojo.xp_passage(id,document)
);
CREATE INDEX xp_passage_fragments ON dojo.xp_fragment(passage);
CREATE TABLE dojo.xp_passage_revision (
 passage uuid REFERENCES dojo.xp_passage, opinion uuid, revision integer, removed_at timestamptz,
 PRIMARY KEY(passage,opinion,revision), FOREIGN KEY(opinion,revision) REFERENCES dojo.xp_revision
);
CREATE INDEX xp_revision_passages ON dojo.xp_passage_revision(opinion,revision);
CREATE TABLE dojo.xp_passage_set (
 passage uuid REFERENCES dojo.xp_passage, target integer REFERENCES dojo.set_collector_snapshot,
 removed_at timestamptz, PRIMARY KEY(passage,target)
);
CREATE INDEX xp_set_passages ON dojo.xp_passage_set(target);
CREATE TABLE dojo.xp_set_allocation (
 snapshot integer NOT NULL REFERENCES dojo.set_collector_snapshot, batch uuid NOT NULL REFERENCES dojo.xp_batch,
 slice uuid, evidence text NOT NULL CHECK(btrim(evidence)<>''),
 FOREIGN KEY(slice,batch) REFERENCES dojo.xp_slice(id,batch),
 UNIQUE NULLS NOT DISTINCT(snapshot,batch,slice), UNIQUE(slice)
);
CREATE INDEX xp_set_batch ON dojo.xp_set_allocation(batch);
CREATE TABLE dojo.xp_passage_clan (
 passage uuid REFERENCES dojo.xp_passage, target bigint REFERENCES dojo.clan_tcdb_snapshot,
 removed_at timestamptz, PRIMARY KEY(passage,target)
);
CREATE INDEX xp_clan_passages ON dojo.xp_passage_clan(target);
CREATE TABLE dojo.xp_clan_allocation (
 snapshot bigint NOT NULL REFERENCES dojo.clan_tcdb_snapshot, batch uuid NOT NULL REFERENCES dojo.xp_batch,
 slice uuid, evidence text NOT NULL CHECK(btrim(evidence)<>''),
 FOREIGN KEY(slice,batch) REFERENCES dojo.xp_slice(id,batch),
 UNIQUE NULLS NOT DISTINCT(snapshot,batch,slice)
);
CREATE INDEX xp_clan_batch ON dojo.xp_clan_allocation(batch);
CREATE TABLE dojo.xp_passage_homie (
 passage uuid REFERENCES dojo.xp_passage, target bigint REFERENCES dojo.homie_tcdb_snapshot,
 removed_at timestamptz, PRIMARY KEY(passage,target)
);
CREATE INDEX xp_homie_passages ON dojo.xp_passage_homie(target);
CREATE TABLE dojo.xp_homie_allocation (
 snapshot bigint NOT NULL REFERENCES dojo.homie_tcdb_snapshot, batch uuid NOT NULL REFERENCES dojo.xp_batch,
 slice uuid, evidence text NOT NULL CHECK(btrim(evidence)<>''),
 FOREIGN KEY(slice,batch) REFERENCES dojo.xp_slice(id,batch),
 UNIQUE NULLS NOT DISTINCT(snapshot,batch,slice)
);
CREATE INDEX xp_homie_batch ON dojo.xp_homie_allocation(batch);
CREATE TABLE dojo.xp_passage_category (
 passage uuid REFERENCES dojo.xp_passage, target bigint REFERENCES dojo.card_category_snapshot,
 removed_at timestamptz, PRIMARY KEY(passage,target)
);
CREATE INDEX xp_category_passages ON dojo.xp_passage_category(target);
CREATE TABLE dojo.xp_category_allocation (
 snapshot bigint NOT NULL REFERENCES dojo.card_category_snapshot, batch uuid NOT NULL REFERENCES dojo.xp_batch,
 slice uuid, evidence text NOT NULL CHECK(btrim(evidence)<>''),
 FOREIGN KEY(slice,batch) REFERENCES dojo.xp_slice(id,batch),
 UNIQUE NULLS NOT DISTINCT(snapshot,batch,slice)
);
CREATE INDEX xp_category_batch ON dojo.xp_category_allocation(batch);
CREATE TABLE dojo.xp_passage_event (
 passage uuid REFERENCES dojo.xp_passage, target uuid REFERENCES dojo.xp_event,
 removed_at timestamptz, PRIMARY KEY(passage,target)
);
CREATE INDEX xp_event_passages ON dojo.xp_passage_event(target);
CREATE TABLE dojo.xp_passage_subject (
 passage uuid REFERENCES dojo.xp_passage, target uuid REFERENCES dojo.xp_subject,
 removed_at timestamptz, PRIMARY KEY(passage,target)
);
CREATE INDEX xp_subject_passages ON dojo.xp_passage_subject(target);
CREATE TABLE dojo.xp_passage_trade (
 passage uuid REFERENCES dojo.xp_passage, target integer REFERENCES dojo.tcdb_trade,
 removed_at timestamptz, PRIMARY KEY(passage,target)
);
CREATE INDEX xp_trade_passages ON dojo.xp_passage_trade(target);
CREATE TABLE dojo.xp_citation (
 reference_id integer PRIMARY KEY, subject uuid NOT NULL REFERENCES dojo.xp_subject,
 passage uuid NOT NULL REFERENCES dojo.xp_passage, original_ordinal integer NOT NULL CHECK(original_ordinal>0)
);
CREATE INDEX xp_cited_subject ON dojo.xp_citation(subject,passage);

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
     AND relname IN ('xp_shop','xp_office','xp_restaurant','xp_dealer','xp_game','xp_recording','xp_kit','xp_trade','xp_card_set','xp_run','xp_visit','xp_postal','xp_meal','xp_shopping','xp_play','xp_listen','xp_build','xp_milestone','xp_dish','xp_find','xp_lot','xp_batch','xp_slice','xp_lot_event','xp_snapshot_trade','xp_document','xp_passage','xp_fragment','xp_passage_revision','xp_passage_set','xp_set_allocation','xp_passage_clan','xp_clan_allocation','xp_passage_homie','xp_homie_allocation','xp_passage_category','xp_category_allocation','xp_passage_event','xp_passage_subject','xp_passage_trade','xp_citation')) <> 41
 THEN RAISE EXCEPTION 'Incomplete experience schema'; END IF;
END $relations$;
DO $domains$ BEGIN
 IF NOT EXISTS(SELECT FROM pg_constraint WHERE conrelid='dojo.xp_slice'::regclass AND contype='x')
 OR (SELECT count(*) FROM pg_constraint WHERE conrelid='dojo.xp_lot'::regclass AND contype='f')<>2
 OR (SELECT count(*) FROM pg_constraint WHERE conrelid='dojo.xp_build'::regclass AND contype='u')<>1
 THEN RAISE EXCEPTION 'Allocation or build integrity missing'; END IF;
END $domains$;
COMMIT;
