-- WU-1663. Add missing source facts. No authority, permission or visibility changes.
BEGIN;
SET LOCAL search_path=pg_catalog,pg_temp;
SET LOCAL TIME ZONE 'UTC';
SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='45s';
SET LOCAL transaction_timeout='180s';
DO $target$ BEGIN
 IF current_database()<>'tullyelly_db' OR current_user<>'tullyelly_admin' OR session_user<>current_user
 OR coalesce(current_setting('neon.branch_id',true),'') NOT IN ('br-crimson-fog-ae22ws22','br-withered-snow-aea0yck6')
 THEN RAISE EXCEPTION 'Wrong target or operator'; END IF;
END $target$;
SELECT pg_advisory_xact_lock(hashtextextended('cipher:schema-migrations',0));
LOCK TABLE dojo.schema_migration, experiences_private.enrollment, experiences_private.operation IN SHARE ROW EXCLUSIVE MODE;
LOCK TABLE dojo.bricks_day, dojo.bricks_header, dojo.lcs_day, dojo.lcs_header, dojo.review_reference, dojo.review_subject, dojo.review_type, dojo.set_collector_header, dojo.set_collector_snapshot, dojo.tcdb_trade, dojo.tcdb_trade_day, dojo.usps_day, dojo.usps_header IN SHARE MODE;
LOCK TABLE dojo.xp_alias, dojo.xp_build, dojo.xp_card_set, dojo.xp_dealer, dojo.xp_document, dojo.xp_event, dojo.xp_game, dojo.xp_historical_score, dojo.xp_import_digest, dojo.xp_import_section, dojo.xp_kit, dojo.xp_milestone, dojo.xp_office, dojo.xp_origin, dojo.xp_postal, dojo.xp_restaurant, dojo.xp_shop, dojo.xp_snapshot_trade, dojo.xp_subject, dojo.xp_trade, dojo.xp_visit IN SHARE ROW EXCLUSIVE MODE;
DO $baseline$ BEGIN
 IF EXISTS(WITH expected(filename,checksum) AS (VALUES
('111_experience_core.sql','7305d692c894a5d6ba23a9b83cc502218c31fa06b5c1c35a9d83821962124b0b'),
('112_experience_domains.sql','b034d4269baf0641b1e3de215782c64149dbbf77a6f798dbfd31be601b69dc8c'),
('113_experience_history.sql','6b124578ed11fede1910fbd1081d22265068a9c2576df523cc1dd81ae0d7ee19'),
('114_xp_lcs_save_v1.sql','43685d9c8cbcc3661b6ad93d9f764b7a7099ec2cf240ffd95a6be6e14e31faf2'),
('115_xp_trade_save_v1.sql','bb1c1951603a774cc8f5aacb57bd58cbf707d82aaf1f5f85a86a285e20e90004'),
('116_xp_sets_save_v1.sql','6c5166b82528d29ff7fb40f964d5bf608f4e353809edf0f381a22e1d71aa15a1'),
('117_xp_link_save_v1.sql','24cd60bb7419a8439e1490b04ba6fffb8d89b7b6254bb5c17b27cee35c1804f5'),
('118_xp_meal_save_v1.sql','8e804390bcb1f4f1dedf06235f721407ed9ca8115637a16094aedbdde636a2f1'),
('119_xp_antique_save_v1.sql','97225828531eb4aa518ec7b8765d5ec974c8ae86857a7039552d149c80566c95'),
('120_xp_postal_save_v1.sql','4fe8fc4c1e2e8c75b7b23bf956d7093ad0bfe2cf5d23d3416649029b32839881'),
('121_xp_play_save_v1.sql','d90f0dfbe697ac805faea89ca4fbc737735a4785189ab9382fe9539c002035fa'),
('122_xp_build_save_v1.sql','83588661e7561efe62b825dc5869ebf5415cb650a458118071c13f23771e35fd'),
('123_xp_listen_save_v1.sql','0748ab932164276076bf0b588e814c8adfeabbbbb372392ab807e16f556c8d3b'),
('124_lcs_disabled_boundary.sql','d0325d08e6e73c62cf01af29dbbf6c7bc6936ed620fc459bc0a3e70fbe726492'),
('125_lcs_audit_gate.sql','30ce41a0a546cf7986e40d37cce130d78cdb15373e4599977b64f84eb9ce57ba'),
('126_protected_dependencies.sql','bba31e02fc5db5b877589107602373e0913697b409e3e0bd6cbb8e24250f3773'),
('127_lcs_enrollment_window.sql','4391018fae2869c48f683ddcd4916154ff38a726605829cfbcabf7a4d49e31b3'),
('128_lcs_dev_login.sql','454b3ef9018c6685487df297a80ab890306e8598c4a43604a392ffaa4653d034'),
('129_lcs_dev_bootstrap.sql','38c2e4ef04e75fb8b8829224b2aa4da345397a32f5ac159ff93e84f878889661'),
('130_experiences_group.sql','df9b49d77dfa81709526782ea8793c2e84854bf5dd393b6bb5ae933d6956a480'),
('131_experiences_lcs_dev.sql','999ea2633ee8822b0557b5b26f8d26faa31a016e02621e866597aae547f1db1e'),
('132_experiences_session_guard.sql','0abf6438e6c5650aa38c0de9c260c3ade8dcf316016435bb11090127c203224a'),
('133_experiences_postal_dev.sql','79204aaf5ebfc2de5ff49060ffea04683de8af4bb8c8182a77509630c6be9efb'),
('134_disable_lcs.sql','09acb48b5498b7b7a9ee32852a5abd55f8ba1076a43f13b1ae9c095b142880b3'),
('135_reconcile_experiences.sql','2017aa5f8728822844a2aa104677215d4095c62c2c294f45038fe8c15190ccba'),
('136_experiences_dev_login.sql','05e01c37f9daea1c59256c09acf4e8fc213e53f610a2ef1d69986cc3b2281b81'),
('137_group_stop_rehearsal.sql','a20de8f368d2919a81b002ee38cd011a3a49b91fafa8417ee6ae7f6bd328317f'),
('138_clear_stop_approval.sql','6d512b4296bf96e2863f049c0c8057f829064b1b3f3c00afa02889401feadebb')
 ), actual AS (SELECT * FROM dojo.schema_migration WHERE substring(filename from '^[0-9]+')::numeric>=111
 AND filename<>'139_experience_catchup.sql')
 SELECT FROM expected e FULL JOIN actual a USING(filename)
 WHERE a.filename IS NULL OR e.filename IS NULL OR a.checksum IS DISTINCT FROM e.checksum
 OR a.checksum_algorithm IS DISTINCT FROM 'sha256' OR a.status IS DISTINCT FROM 'applied'
 OR a.applied_at IS NULL OR a.error_message IS NOT NULL)
 THEN RAISE EXCEPTION 'Unexpected migration history'; END IF;
 IF (SELECT count(*) FROM experiences_private.enrollment)<>1
 OR NOT EXISTS(SELECT FROM experiences_private.enrollment WHERE singleton AND NOT enabled
 AND branch_id=current_setting('neon.branch_id') AND login=CASE branch_id WHEN 'br-crimson-fog-ae22ws22'
 THEN 'experiences_runtime_dev' ELSE 'experiences_runtime_prod' END)
 OR (SELECT count(*) FROM experiences_private.operation)<>2
 OR EXISTS(SELECT FROM experiences_private.operation WHERE enabled OR approval IS NOT NULL OR approved_at IS NOT NULL)
 OR EXISTS(SELECT FROM experiences_private.audit)
 OR EXISTS(SELECT FROM pg_stat_activity WHERE usename IN ('experiences_runtime_dev','experiences_runtime_prod'))
 OR EXISTS(SELECT FROM dojo.xp_event WHERE source_table IS NULL OR public OR withdrawn_at IS NOT NULL)
 OR EXISTS(SELECT FROM dojo.xp_subject WHERE public OR retired_at IS NOT NULL)
 OR EXISTS(SELECT FROM dojo.xp_opinion)
 OR EXISTS(SELECT FROM dojo.xp_document WHERE status<>'held')
 THEN RAISE EXCEPTION 'Expected closed pre-cutover state'; END IF;
 IF EXISTS(SELECT FROM pg_class c WHERE c.relnamespace='dojo'::regnamespace AND left(c.relname,3)='xp_'
 AND (c.relowner<>current_user::regrole OR c.relrowsecurity
 OR EXISTS(SELECT FROM pg_trigger WHERE tgrelid=c.oid AND NOT tgisinternal)
 OR EXISTS(SELECT FROM pg_constraint WHERE conrelid=c.oid AND NOT convalidated)
 OR EXISTS(SELECT FROM pg_index WHERE indrelid=c.oid AND NOT indisvalid)))
 THEN RAISE EXCEPTION 'Unexpected owner, trigger, RLS or invalid constraint/index'; END IF;
END $baseline$;
DO $unused$ BEGIN
 IF EXISTS(SELECT FROM dojo.schema_migration WHERE filename LIKE '139%') THEN RAISE EXCEPTION '139 occupied'; END IF;
END $unused$;
-- The publication remains held. Only the surrounding file changed.
UPDATE dojo.xp_import_section SET file_hash='0719d9e5eb3a8ccf65590f7c215653d59c5d5754c4ce9f0a4fe536a445de09db'
 WHERE slug='agents' AND ordinal=4 AND file_hash='2b07510a079a1dfd459f40f2bc0ae7d9ecdfbbe4fab1a28668090e0a705139b2'
 AND section_hash='efdf8153ff31f520c8c5f376b8b9927776a22acdcf2079ef5ad0902dfc3d65b2';
UPDATE dojo.xp_document SET source_hash='0719d9e5eb3a8ccf65590f7c215653d59c5d5754c4ce9f0a4fe536a445de09db'
 WHERE slug='agents' AND status='held' AND source_hash='2b07510a079a1dfd459f40f2bc0ae7d9ecdfbbe4fab1a28668090e0a705139b2';
-- Preserve target-local identities. The parity check rejects every conflicting match.
INSERT INTO dojo.xp_origin (relation_name,source_id,created_at,created_by,updated_at,updated_by)
SELECT 'review_type',id::bigint,created_at,created_by::text,updated_at,updated_by::text FROM dojo.review_type
UNION ALL
SELECT 'review_subject',id::bigint,created_at,created_by::text,updated_at,updated_by::text FROM dojo.review_subject
UNION ALL
SELECT 'review_reference',id::bigint,created_at,created_by::text,updated_at,updated_by::text FROM dojo.review_reference
UNION ALL
SELECT 'lcs_header',id::bigint,created_at,created_by::text,updated_at,updated_by::text FROM dojo.lcs_header
UNION ALL
SELECT 'usps_header',id::bigint,created_at,created_by::text,updated_at,updated_by::text FROM dojo.usps_header
UNION ALL
SELECT 'bricks_header',id::bigint,created_at,created_by::text,updated_at,updated_by::text FROM dojo.bricks_header
UNION ALL
SELECT 'lcs_day',id::bigint,created_at,created_by::text,updated_at,updated_by::text FROM dojo.lcs_day
UNION ALL
SELECT 'usps_day',id::bigint,created_at,created_by::text,updated_at,updated_by::text FROM dojo.usps_day
UNION ALL
SELECT 'bricks_day',id::bigint,created_at,created_by::text,updated_at,updated_by::text FROM dojo.bricks_day
UNION ALL
SELECT 'tcdb_trade',id::bigint,created_at,created_by::text,updated_at,updated_by::text FROM dojo.tcdb_trade
UNION ALL
SELECT 'tcdb_trade_day',id::bigint,created_at,created_by::text,updated_at,updated_by::text FROM dojo.tcdb_trade_day
UNION ALL
SELECT 'set_collector_header',id::bigint,created_at,created_by::text,updated_at,updated_by::text FROM dojo.set_collector_header
UNION ALL
SELECT 'set_collector_snapshot',id::bigint,created_at,created_by::text,updated_at,updated_by::text FROM dojo.set_collector_snapshot
ON CONFLICT DO NOTHING;

INSERT INTO dojo.xp_import_digest (relation_name,source_id,digest)
SELECT 'review_type',id::bigint,sha256(convert_to(to_jsonb(src)::text,'UTF8')) FROM dojo.review_type src
UNION ALL
SELECT 'review_subject',id::bigint,sha256(convert_to(to_jsonb(src)::text,'UTF8')) FROM dojo.review_subject src
UNION ALL
SELECT 'review_reference',id::bigint,sha256(convert_to(to_jsonb(src)::text,'UTF8')) FROM dojo.review_reference src
UNION ALL
SELECT 'lcs_header',id::bigint,sha256(convert_to(to_jsonb(src)::text,'UTF8')) FROM dojo.lcs_header src
UNION ALL
SELECT 'usps_header',id::bigint,sha256(convert_to(to_jsonb(src)::text,'UTF8')) FROM dojo.usps_header src
UNION ALL
SELECT 'bricks_header',id::bigint,sha256(convert_to(to_jsonb(src)::text,'UTF8')) FROM dojo.bricks_header src
UNION ALL
SELECT 'lcs_day',id::bigint,sha256(convert_to(to_jsonb(src)::text,'UTF8')) FROM dojo.lcs_day src
UNION ALL
SELECT 'usps_day',id::bigint,sha256(convert_to(to_jsonb(src)::text,'UTF8')) FROM dojo.usps_day src
UNION ALL
SELECT 'bricks_day',id::bigint,sha256(convert_to(to_jsonb(src)::text,'UTF8')) FROM dojo.bricks_day src
UNION ALL
SELECT 'tcdb_trade',id::bigint,sha256(convert_to(to_jsonb(src)::text,'UTF8')) FROM dojo.tcdb_trade src
UNION ALL
SELECT 'tcdb_trade_day',id::bigint,sha256(convert_to(to_jsonb(src)::text,'UTF8')) FROM dojo.tcdb_trade_day src
UNION ALL
SELECT 'set_collector_header',id::bigint,sha256(convert_to(to_jsonb(src)::text,'UTF8')) FROM dojo.set_collector_header src
UNION ALL
SELECT 'set_collector_snapshot',id::bigint,sha256(convert_to(to_jsonb(src)::text,'UTF8')) FROM dojo.set_collector_snapshot src
ON CONFLICT DO NOTHING;

INSERT INTO dojo.xp_subject (kind,canonical,display_name,url)
SELECT t.slug,s.external_id,s.name,s.url FROM dojo.review_subject s JOIN dojo.review_type t ON t.id=s.review_type_id
UNION ALL SELECT 'lcs',lcs_slug,lcs_name,url FROM dojo.lcs_header
UNION ALL SELECT 'usps',city_slug,city_name,NULL FROM dojo.usps_header
UNION ALL SELECT 'bricks',lego_id,set_name,NULL FROM dojo.bricks_header
UNION ALL SELECT 'trade',trade_id,NULL,NULL FROM dojo.tcdb_trade
UNION ALL SELECT 'sets',set_slug,set_name,tcdb_set_url FROM dojo.set_collector_header
ON CONFLICT DO NOTHING;

INSERT INTO dojo.xp_alias (kind,namespace,token,subject,evidence)
SELECT kind,'canonical',canonical,id,'original key' FROM dojo.xp_subject
UNION ALL SELECT t.slug,'review_subject',s.id::text,x.id,'legacy subject'
 FROM dojo.review_subject s JOIN dojo.review_type t ON t.id=s.review_type_id
 JOIN dojo.xp_subject x ON (x.kind,x.canonical)=(t.slug,s.external_id)
UNION ALL SELECT m.kind,'mdx',m.token,x.id,m.slug
 FROM dojo.xp_import_section m JOIN dojo.xp_subject x ON (x.kind,x.canonical)=(m.kind,m.external_key)
 WHERE m.kind='table-schema'
ON CONFLICT DO NOTHING;

INSERT INTO dojo.xp_shop (subject,legacy_id,city,state)
SELECT x.id,s.id,s.city,s.state FROM dojo.lcs_header s JOIN dojo.xp_subject x ON x.kind='lcs' AND x.canonical=s.lcs_slug
ON CONFLICT DO NOTHING;

INSERT INTO dojo.xp_office (subject,legacy_id,state)
SELECT x.id,s.id,s.state FROM dojo.usps_header s JOIN dojo.xp_subject x ON x.kind='usps' AND x.canonical=s.city_slug
ON CONFLICT DO NOTHING;

INSERT INTO dojo.xp_kit (subject,legacy_id,subset,lego_id,tag,pieces)
SELECT x.id,s.id,s.subset,s.lego_id,s.tag,s.piece_count FROM dojo.bricks_header s JOIN dojo.xp_subject x ON x.kind='bricks' AND x.canonical=s.lego_id
ON CONFLICT DO NOTHING;

INSERT INTO dojo.xp_trade (subject,trade_pk)
SELECT x.id,s.id FROM dojo.tcdb_trade s JOIN dojo.xp_subject x ON x.kind='trade' AND x.canonical=s.trade_id
ON CONFLICT DO NOTHING;

INSERT INTO dojo.xp_card_set (subject,header)
SELECT x.id,s.id FROM dojo.set_collector_header s JOIN dojo.xp_subject x ON x.kind='sets' AND x.canonical=s.set_slug
ON CONFLICT DO NOTHING;

INSERT INTO dojo.xp_game (subject)
SELECT id FROM dojo.xp_subject WHERE kind='save-point'
ON CONFLICT DO NOTHING;

INSERT INTO dojo.xp_restaurant (subject)
SELECT id FROM dojo.xp_subject WHERE kind='table-schema'
ON CONFLICT DO NOTHING;

INSERT INTO dojo.xp_dealer (subject)
SELECT id FROM dojo.xp_subject WHERE kind='golden-age'
ON CONFLICT DO NOTHING;

INSERT INTO dojo.xp_event (subject,kind,occurred_on,stop,logged_at,actor,source_table,source_id)
SELECT x.subject,'lcs',d.visit_date,row_number() OVER (PARTITION BY x.subject,d.visit_date ORDER BY d.id)::integer,
 d.created_at,coalesce(d.created_by,'unknown'),'lcs_day',d.id::bigint
 FROM dojo.lcs_day d JOIN dojo.xp_shop x ON x.legacy_id=d.lcs_header_id
UNION ALL
SELECT x.subject,'usps',d.visit_date,row_number() OVER (PARTITION BY x.subject,d.visit_date ORDER BY d.id)::integer,
 d.created_at,coalesce(d.created_by,'unknown'),'usps_day',d.id::bigint
 FROM dojo.usps_day d JOIN dojo.xp_office x ON x.legacy_id=d.usps_header_id
UNION ALL
SELECT x.subject,'bricks',d.build_date,row_number() OVER (PARTITION BY x.subject,d.build_date ORDER BY d.id)::integer,
 d.created_at,coalesce(d.created_by,'unknown'),'bricks_day',d.id::bigint
 FROM dojo.bricks_day d JOIN dojo.xp_kit x ON x.legacy_id=d.bricks_header_id
UNION ALL
SELECT x.subject,'trade',d.trade_date,row_number() OVER (PARTITION BY x.subject,d.trade_date ORDER BY d.id)::integer,
 d.created_at,coalesce(d.created_by,'unknown'),'tcdb_trade_day',d.id::bigint
 FROM dojo.tcdb_trade_day d JOIN dojo.tcdb_trade h ON h.trade_id=d.trade_id JOIN dojo.xp_trade x ON x.trade_pk=h.id
ON CONFLICT DO NOTHING;

INSERT INTO dojo.xp_visit (event,subject,day)
SELECT e.id,e.subject,d.visit_date FROM dojo.xp_event e JOIN dojo.lcs_day d ON e.source_table='lcs_day' AND e.source_id=d.id
ON CONFLICT DO NOTHING;

INSERT INTO dojo.xp_postal (event,subject,day)
SELECT e.id,e.subject,d.visit_date FROM dojo.xp_event e JOIN dojo.usps_day d ON e.source_table='usps_day' AND e.source_id=d.id
ON CONFLICT DO NOTHING;

INSERT INTO dojo.xp_build (event,subject,day,bags)
SELECT e.id,e.subject,d.build_date,d.bags FROM dojo.xp_event e JOIN dojo.bricks_day d ON e.source_table='bricks_day' AND e.source_id=d.id
ON CONFLICT DO NOTHING;

INSERT INTO dojo.xp_milestone (event,subject,day,side)
SELECT e.id,e.subject,d.trade_date,d.side FROM dojo.xp_event e JOIN dojo.tcdb_trade_day d ON e.source_table='tcdb_trade_day' AND e.source_id=d.id
ON CONFLICT DO NOTHING;

INSERT INTO dojo.xp_historical_score (source_table,source_id,subject,raw_score,score,attribution)
SELECT 'lcs_header',h.id::bigint,x.id,NULL::text,h.rating,'undated' FROM dojo.lcs_header h
 JOIN dojo.xp_subject x ON x.kind='lcs' AND x.canonical=h.lcs_slug WHERE h.rating IS NOT NULL
UNION ALL
SELECT 'usps_header',h.id::bigint,x.id,NULL::text,h.rating,'undated' FROM dojo.usps_header h
 JOIN dojo.xp_subject x ON x.kind='usps' AND x.canonical=h.city_slug WHERE h.rating IS NOT NULL
UNION ALL
SELECT 'bricks_header',h.id::bigint,x.id,NULL::text,h.review_score,'undated' FROM dojo.bricks_header h
 JOIN dojo.xp_subject x ON x.kind='bricks' AND x.canonical=h.lego_id WHERE h.review_score IS NOT NULL
UNION ALL
SELECT 'set_collector_header',h.id::bigint,x.id,NULL::text,h.rating,'undated' FROM dojo.set_collector_header h
 JOIN dojo.xp_subject x ON x.kind='sets' AND x.canonical=h.set_slug WHERE h.rating IS NOT NULL
UNION ALL
SELECT 'review_reference',r.id,a.subject,r.rating_raw,r.rating_numeric,
 CASE WHEN r.post_slug IN ('draft','usa-usa-usa') THEN 'aggregate' ELSE 'unknown' END
 FROM dojo.review_reference r JOIN dojo.xp_alias a ON a.namespace='review_subject' AND a.token=r.review_subject_id::text
 WHERE r.rating_raw IS NOT NULL OR r.rating_numeric IS NOT NULL
ON CONFLICT DO NOTHING;

INSERT INTO dojo.xp_snapshot_trade (snapshot,trade,evidence)
SELECT s.id,t.id,'legacy-related' FROM dojo.set_collector_snapshot s JOIN dojo.tcdb_trade t ON t.trade_id=s.tcdb_trade_id
ON CONFLICT DO NOTHING;

DO $parity$
DECLARE failed text;
BEGIN
 SELECT string_agg(relation_name||'='||differences,', ' ORDER BY relation_name) INTO failed FROM (
(WITH expected AS (
VALUES
('agents','save-point','minecraft','minecraft',4,'0719d9e5eb3a8ccf65590f7c215653d59c5d5754c4ce9f0a4fe536a445de09db','efdf8153ff31f520c8c5f376b8b9927776a22acdcf2079ef5ad0902dfc3d65b2',1820,2552),
('call-a-save-point','save-point','mewgenics','mewgenics',1,'7bd72d176ae9e4ccc04be997ea0244edb66fdd1907f88cdd3db7cd222f4957c8','a728ee48766bf892c06e761979837dcf1ab1468b5eb8b1dbf8232d6da310e458',133,1663),
('day-two','save-point','gta-vi','gta-vi',2,'1da7787ecee4760f6b6ea20b35ecf30c97d351c864303918c7d3f076871560f8','373884f5b1f7177101bf32f076d893f2b21a8ac2c236aa477b75cbffab6e3254',228,821),
('deadpool-chrome','table-schema','10','harvest-bread',2,'30821607d5b2c18c4f7398356c7935436e90108746c41763d17fc3013f5825f1','83da76568054e538b488037c2ea6abf578b0b3816d11da0e356aa77d615f97e1',1498,2009),
('desolation-of-smaug','save-point','gta-vi','gta-vi',3,'c3b43b923ddee87e5341fbed939cc8b60f6c642920abf94dd7e779ca15666f20','9e8dd1f8bec1196a8ae300ddaf8a01db4153777283c6b7022d0b79b11f68aab2',3196,3647),
('dr-no','save-point','gta-vi','gta-vi',2,'74d3e0d8aec871349e1692b98b536bc2a5d8a3b0fbb7ced78cfd9a8a76a9d41d','4bea2cc645dbf0f327c922a669f4755643717f1764486bdd9117de151e7457f2',656,917),
('draft','table-schema','2','draft-gastropub',1,'e8feb4c9777da954c5ba3ab24dc08ae5e3232a426370ada57f2dd42a3e1b8aec','d5042f727cd33d6969ebdb1a7dddac03069ddefe024717ea87353cbbb293694c',126,1344),
('gta-vi-released','save-point','gta-vi','gta-vi',2,'3913f241454c7c63d88512b14880a3ab7e8de8674ee453a0dd1bed4c1fd35a01','ff26ea8ac015337b61984deccccd7013d02a2fdf788f7c5265281f95496b25cc',1323,2092),
('have-box-will-travel','golden-age','antique-up','antique-up',2,'90f5388b6cf72868cbbf75d64f119f606a8a5594ca4f29273a9747b8ced2501b','c166f9a881d0bd8962ef9d087da3c87e839907429c441d396c90fd369ed4861a',598,1593),
('interviews','save-point','gta-vi','gta-vi',4,'5cd4c7822c2d6d3fb7a7fc7ad8ceff9b29e281817de973decd9fc1fa4e7e1ecf','72daa4ecf51fe6e19f5a2a3e09fbcfc5d0ab5b224a65112b0787f434637758c6',2585,2966),
('self-care','golden-age','originals','originals',2,'da89028e70f9cb444f175b61112b3069ae00487fddc366f6963ccb0865a40e6f','7e0372feb8b4885862a5576b647d0502f0733b5515eb33fc66a1b7ff5f3e58e8',675,2076),
('skyfall','save-point','gta-vi','gta-vi',1,'bf9032d61d06d884ab5ff1ec14f0b3ab99f1d1e75f92a86bbfd537aa77f3a69e','a0fe67a991d2e089d321fa73f0160a54dc511060662bdbae8293ad3b5fcdf750',112,441),
('skyfall','save-point','gta-vi','gta-vi',3,'bf9032d61d06d884ab5ff1ec14f0b3ab99f1d1e75f92a86bbfd537aa77f3a69e','12fab7ab676dc86dfedfb2dc45ede24b0047f5f9bb91d2dd940432d143f01917',1761,2492),
('trouble-mountain','save-point','gta-vi','gta-vi',2,'9957647d41c0275ca73f24c289963df60f21442399a589b56777d25f6a2c1e29','cb087ded6641d71a289e22bba6cb5114473b6a9f89d7d0a6acdf0cb334b40a6a',696,1043),
('usa-usa-usa','table-schema','1','colossal-cafe',2,'1540abd0c9535e38833f25e3f1fe4439ab322f7ae05b7fa66dde7aa7208dede0','17a66d499c1ee4bfe26defc247247f2901d65242051e32939c1099b8696d24c0',528,1334),
('wuthering-heights','golden-age','half-price','half-price',4,'6b9e272df35116ec2a92cf04b5d0c103197b8a7513ab1f53217cff00985f004e','b12daa9b0ce02c6815a82be7fd5bb0e391576328a2f7eb890fd0f2837ae73a64',1433,2334)
), actual AS (SELECT slug,kind,token,external_key,ordinal,file_hash,section_hash,first_byte,end_byte FROM dojo.xp_import_section )
SELECT 'import_section' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT 'review_type',id::bigint,created_at,created_by::text,updated_at,updated_by::text FROM dojo.review_type
UNION ALL
SELECT 'review_subject',id::bigint,created_at,created_by::text,updated_at,updated_by::text FROM dojo.review_subject
UNION ALL
SELECT 'review_reference',id::bigint,created_at,created_by::text,updated_at,updated_by::text FROM dojo.review_reference
UNION ALL
SELECT 'lcs_header',id::bigint,created_at,created_by::text,updated_at,updated_by::text FROM dojo.lcs_header
UNION ALL
SELECT 'usps_header',id::bigint,created_at,created_by::text,updated_at,updated_by::text FROM dojo.usps_header
UNION ALL
SELECT 'bricks_header',id::bigint,created_at,created_by::text,updated_at,updated_by::text FROM dojo.bricks_header
UNION ALL
SELECT 'lcs_day',id::bigint,created_at,created_by::text,updated_at,updated_by::text FROM dojo.lcs_day
UNION ALL
SELECT 'usps_day',id::bigint,created_at,created_by::text,updated_at,updated_by::text FROM dojo.usps_day
UNION ALL
SELECT 'bricks_day',id::bigint,created_at,created_by::text,updated_at,updated_by::text FROM dojo.bricks_day
UNION ALL
SELECT 'tcdb_trade',id::bigint,created_at,created_by::text,updated_at,updated_by::text FROM dojo.tcdb_trade
UNION ALL
SELECT 'tcdb_trade_day',id::bigint,created_at,created_by::text,updated_at,updated_by::text FROM dojo.tcdb_trade_day
UNION ALL
SELECT 'set_collector_header',id::bigint,created_at,created_by::text,updated_at,updated_by::text FROM dojo.set_collector_header
UNION ALL
SELECT 'set_collector_snapshot',id::bigint,created_at,created_by::text,updated_at,updated_by::text FROM dojo.set_collector_snapshot
), actual AS (SELECT relation_name,source_id,created_at,created_by,updated_at,updated_by FROM dojo.xp_origin )
SELECT 'origin' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT 'review_type',id::bigint,sha256(convert_to(to_jsonb(src)::text,'UTF8')) FROM dojo.review_type src
UNION ALL
SELECT 'review_subject',id::bigint,sha256(convert_to(to_jsonb(src)::text,'UTF8')) FROM dojo.review_subject src
UNION ALL
SELECT 'review_reference',id::bigint,sha256(convert_to(to_jsonb(src)::text,'UTF8')) FROM dojo.review_reference src
UNION ALL
SELECT 'lcs_header',id::bigint,sha256(convert_to(to_jsonb(src)::text,'UTF8')) FROM dojo.lcs_header src
UNION ALL
SELECT 'usps_header',id::bigint,sha256(convert_to(to_jsonb(src)::text,'UTF8')) FROM dojo.usps_header src
UNION ALL
SELECT 'bricks_header',id::bigint,sha256(convert_to(to_jsonb(src)::text,'UTF8')) FROM dojo.bricks_header src
UNION ALL
SELECT 'lcs_day',id::bigint,sha256(convert_to(to_jsonb(src)::text,'UTF8')) FROM dojo.lcs_day src
UNION ALL
SELECT 'usps_day',id::bigint,sha256(convert_to(to_jsonb(src)::text,'UTF8')) FROM dojo.usps_day src
UNION ALL
SELECT 'bricks_day',id::bigint,sha256(convert_to(to_jsonb(src)::text,'UTF8')) FROM dojo.bricks_day src
UNION ALL
SELECT 'tcdb_trade',id::bigint,sha256(convert_to(to_jsonb(src)::text,'UTF8')) FROM dojo.tcdb_trade src
UNION ALL
SELECT 'tcdb_trade_day',id::bigint,sha256(convert_to(to_jsonb(src)::text,'UTF8')) FROM dojo.tcdb_trade_day src
UNION ALL
SELECT 'set_collector_header',id::bigint,sha256(convert_to(to_jsonb(src)::text,'UTF8')) FROM dojo.set_collector_header src
UNION ALL
SELECT 'set_collector_snapshot',id::bigint,sha256(convert_to(to_jsonb(src)::text,'UTF8')) FROM dojo.set_collector_snapshot src
), actual AS (SELECT relation_name,source_id,digest FROM dojo.xp_import_digest )
SELECT 'import_digest' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT t.slug,s.external_id,s.name,s.url FROM dojo.review_subject s JOIN dojo.review_type t ON t.id=s.review_type_id
UNION ALL SELECT 'lcs',lcs_slug,lcs_name,url FROM dojo.lcs_header
UNION ALL SELECT 'usps',city_slug,city_name,NULL FROM dojo.usps_header
UNION ALL SELECT 'bricks',lego_id,set_name,NULL FROM dojo.bricks_header
UNION ALL SELECT 'trade',trade_id,NULL,NULL FROM dojo.tcdb_trade
UNION ALL SELECT 'sets',set_slug,set_name,tcdb_set_url FROM dojo.set_collector_header
), actual AS (SELECT kind,canonical,display_name,url FROM dojo.xp_subject )
SELECT 'subject' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT kind,'canonical',canonical,id,'original key' FROM dojo.xp_subject
UNION ALL SELECT t.slug,'review_subject',s.id::text,x.id,'legacy subject'
 FROM dojo.review_subject s JOIN dojo.review_type t ON t.id=s.review_type_id
 JOIN dojo.xp_subject x ON (x.kind,x.canonical)=(t.slug,s.external_id)
UNION ALL SELECT m.kind,'mdx',m.token,x.id,m.slug
 FROM dojo.xp_import_section m JOIN dojo.xp_subject x ON (x.kind,x.canonical)=(m.kind,m.external_key)
 WHERE m.kind='table-schema'
), actual AS (SELECT kind,namespace,token,subject,evidence FROM dojo.xp_alias )
SELECT 'alias' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT x.id,s.id,s.city,s.state FROM dojo.lcs_header s JOIN dojo.xp_subject x ON x.kind='lcs' AND x.canonical=s.lcs_slug
), actual AS (SELECT subject,legacy_id,city,state FROM dojo.xp_shop )
SELECT 'shop' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT x.id,s.id,s.state FROM dojo.usps_header s JOIN dojo.xp_subject x ON x.kind='usps' AND x.canonical=s.city_slug
), actual AS (SELECT subject,legacy_id,state FROM dojo.xp_office )
SELECT 'office' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT x.id,s.id,s.subset,s.lego_id,s.tag,s.piece_count FROM dojo.bricks_header s JOIN dojo.xp_subject x ON x.kind='bricks' AND x.canonical=s.lego_id
), actual AS (SELECT subject,legacy_id,subset,lego_id,tag,pieces FROM dojo.xp_kit )
SELECT 'kit' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT x.id,s.id FROM dojo.tcdb_trade s JOIN dojo.xp_subject x ON x.kind='trade' AND x.canonical=s.trade_id
), actual AS (SELECT subject,trade_pk FROM dojo.xp_trade )
SELECT 'trade' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT x.id,s.id FROM dojo.set_collector_header s JOIN dojo.xp_subject x ON x.kind='sets' AND x.canonical=s.set_slug
), actual AS (SELECT subject,header FROM dojo.xp_card_set )
SELECT 'card_set' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT id FROM dojo.xp_subject WHERE kind='save-point'
), actual AS (SELECT subject FROM dojo.xp_game )
SELECT 'game' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT id FROM dojo.xp_subject WHERE kind='table-schema'
), actual AS (SELECT subject FROM dojo.xp_restaurant )
SELECT 'restaurant' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT id FROM dojo.xp_subject WHERE kind='golden-age'
), actual AS (SELECT subject FROM dojo.xp_dealer )
SELECT 'dealer' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT x.subject,'lcs',d.visit_date,row_number() OVER (PARTITION BY x.subject,d.visit_date ORDER BY d.id)::integer,
 d.created_at,coalesce(d.created_by,'unknown'),'lcs_day',d.id::bigint
 FROM dojo.lcs_day d JOIN dojo.xp_shop x ON x.legacy_id=d.lcs_header_id
UNION ALL
SELECT x.subject,'usps',d.visit_date,row_number() OVER (PARTITION BY x.subject,d.visit_date ORDER BY d.id)::integer,
 d.created_at,coalesce(d.created_by,'unknown'),'usps_day',d.id::bigint
 FROM dojo.usps_day d JOIN dojo.xp_office x ON x.legacy_id=d.usps_header_id
UNION ALL
SELECT x.subject,'bricks',d.build_date,row_number() OVER (PARTITION BY x.subject,d.build_date ORDER BY d.id)::integer,
 d.created_at,coalesce(d.created_by,'unknown'),'bricks_day',d.id::bigint
 FROM dojo.bricks_day d JOIN dojo.xp_kit x ON x.legacy_id=d.bricks_header_id
UNION ALL
SELECT x.subject,'trade',d.trade_date,row_number() OVER (PARTITION BY x.subject,d.trade_date ORDER BY d.id)::integer,
 d.created_at,coalesce(d.created_by,'unknown'),'tcdb_trade_day',d.id::bigint
 FROM dojo.tcdb_trade_day d JOIN dojo.tcdb_trade h ON h.trade_id=d.trade_id JOIN dojo.xp_trade x ON x.trade_pk=h.id
), actual AS (SELECT subject,kind,occurred_on,stop,logged_at,actor,source_table,source_id FROM dojo.xp_event )
SELECT 'event' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT e.id,e.subject,d.visit_date FROM dojo.xp_event e JOIN dojo.lcs_day d ON e.source_table='lcs_day' AND e.source_id=d.id
), actual AS (SELECT event,subject,day FROM dojo.xp_visit )
SELECT 'visit' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT e.id,e.subject,d.visit_date FROM dojo.xp_event e JOIN dojo.usps_day d ON e.source_table='usps_day' AND e.source_id=d.id
), actual AS (SELECT event,subject,day FROM dojo.xp_postal )
SELECT 'postal' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT e.id,e.subject,d.build_date,d.bags FROM dojo.xp_event e JOIN dojo.bricks_day d ON e.source_table='bricks_day' AND e.source_id=d.id
), actual AS (SELECT event,subject,day,bags FROM dojo.xp_build )
SELECT 'build' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT e.id,e.subject,d.trade_date,d.side FROM dojo.xp_event e JOIN dojo.tcdb_trade_day d ON e.source_table='tcdb_trade_day' AND e.source_id=d.id
), actual AS (SELECT event,subject,day,side FROM dojo.xp_milestone )
SELECT 'milestone' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT 'lcs_header',h.id::bigint,x.id,NULL::text,h.rating,'undated' FROM dojo.lcs_header h
 JOIN dojo.xp_subject x ON x.kind='lcs' AND x.canonical=h.lcs_slug WHERE h.rating IS NOT NULL
UNION ALL
SELECT 'usps_header',h.id::bigint,x.id,NULL::text,h.rating,'undated' FROM dojo.usps_header h
 JOIN dojo.xp_subject x ON x.kind='usps' AND x.canonical=h.city_slug WHERE h.rating IS NOT NULL
UNION ALL
SELECT 'bricks_header',h.id::bigint,x.id,NULL::text,h.review_score,'undated' FROM dojo.bricks_header h
 JOIN dojo.xp_subject x ON x.kind='bricks' AND x.canonical=h.lego_id WHERE h.review_score IS NOT NULL
UNION ALL
SELECT 'set_collector_header',h.id::bigint,x.id,NULL::text,h.rating,'undated' FROM dojo.set_collector_header h
 JOIN dojo.xp_subject x ON x.kind='sets' AND x.canonical=h.set_slug WHERE h.rating IS NOT NULL
UNION ALL
SELECT 'review_reference',r.id,a.subject,r.rating_raw,r.rating_numeric,
 CASE WHEN r.post_slug IN ('draft','usa-usa-usa') THEN 'aggregate' ELSE 'unknown' END
 FROM dojo.review_reference r JOIN dojo.xp_alias a ON a.namespace='review_subject' AND a.token=r.review_subject_id::text
 WHERE r.rating_raw IS NOT NULL OR r.rating_numeric IS NOT NULL
), actual AS (SELECT source_table,source_id,subject,raw_score,score,attribution FROM dojo.xp_historical_score )
SELECT 'historical_score' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT s.id,t.id,'legacy-related' FROM dojo.set_collector_snapshot s JOIN dojo.tcdb_trade t ON t.trade_id=s.tcdb_trade_id
), actual AS (SELECT snapshot,trade,evidence FROM dojo.xp_snapshot_trade )
SELECT 'snapshot_trade' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT DISTINCT r.post_slug,r.post_url,r.post_title,r.post_date,m.file_hash,'held'
 FROM dojo.review_reference r JOIN dojo.xp_import_section m ON m.slug=r.post_slug
), actual AS (SELECT slug,url,title,published_on,source_hash,status FROM dojo.xp_document )
SELECT 'document' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT d.id,m.ordinal,m.section_hash,m.first_byte,m.end_byte
 FROM dojo.xp_document d JOIN dojo.xp_import_section m USING(slug)
), actual AS (SELECT document,ordinal,section_hash,start_offset,end_offset FROM dojo.xp_passage )
SELECT 'passage' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT document,'release-section-'||ordinal,id FROM dojo.xp_passage
), actual AS (SELECT document,anchor,passage FROM dojo.xp_fragment )
SELECT 'fragment' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT p.id,x.id FROM dojo.xp_document d JOIN dojo.xp_import_section m USING(slug)
 JOIN dojo.xp_passage p ON p.document=d.id AND p.ordinal=m.ordinal
 JOIN dojo.xp_subject x ON (x.kind,x.canonical)=(m.kind,m.external_key)
), actual AS (SELECT passage,target FROM dojo.xp_passage_subject )
SELECT 'passage_subject' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT r.id,a.subject,p.id,r.section_ordinal
 FROM dojo.review_reference r JOIN dojo.xp_alias a ON a.namespace='review_subject' AND a.token=r.review_subject_id::text
 JOIN dojo.xp_document d ON d.slug=r.post_slug JOIN dojo.xp_passage p ON p.document=d.id
 JOIN dojo.xp_passage_subject ps ON ps.passage=p.id AND ps.target=a.subject
 WHERE d.slug<>'skyfall' OR p.ordinal=r.section_ordinal
), actual AS (SELECT reference_id,subject,passage,original_ordinal FROM dojo.xp_citation )
SELECT 'citation' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(SELECT 'coverage' AS relation_name, count(*) AS differences FROM (
 SELECT id FROM dojo.review_reference EXCEPT SELECT reference_id FROM dojo.xp_citation
) missing)
UNION ALL
(SELECT 'conservation' AS relation_name, count(*) AS differences FROM (VALUES
 ((SELECT count(*) FROM dojo.xp_event),(SELECT count(*) FROM dojo.lcs_day)+(SELECT count(*) FROM dojo.bricks_day)+(SELECT count(*) FROM dojo.usps_day)+(SELECT count(*) FROM dojo.tcdb_trade_day)),
 ((SELECT count(*) FROM dojo.xp_snapshot_trade),(SELECT count(*) FROM dojo.set_collector_snapshot WHERE tcdb_trade_id IS NOT NULL)),
 ((SELECT count(*) FROM dojo.xp_passage_subject),(SELECT count(*) FROM dojo.xp_passage)),
 ((SELECT count(*) FROM dojo.xp_alias WHERE namespace='mdx'),3::bigint),
 ((SELECT count(*) FROM dojo.xp_subject),(SELECT count(*) FROM dojo.review_subject)+(SELECT count(*) FROM dojo.lcs_header)+(SELECT count(*) FROM dojo.usps_header)+(SELECT count(*) FROM dojo.bricks_header)+(SELECT count(*) FROM dojo.tcdb_trade)+(SELECT count(*) FROM dojo.set_collector_header))
) c(actual,expected) WHERE actual<>expected)
 ) checks WHERE differences<>0;
 IF failed IS NOT NULL THEN RAISE EXCEPTION 'Unreconciled experience records: %',failed; END IF;
END $parity$;
COMMIT;
