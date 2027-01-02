-- WU-1663. Shadow projection only. Only cited published passages contribute reviews.
WITH active AS (
 SELECT id,kind,canonical,display_name FROM dojo.xp_subject
 WHERE public AND retired_at IS NULL
), events AS (
 SELECT s.*,e.id event,e.occurred_on FROM active s
 JOIN dojo.xp_event e ON e.subject=s.id WHERE e.public AND e.withdrawn_at IS NULL
), candidate AS (
 SELECT s.occurred_on AS activity_date,
    'tcdb_trade'::text AS activity_type,
    day.side AS activity_subtype,
    s.canonical AS source_id,
    partner.tcdb_username AS title,
        CASE
            WHEN day.side = 'sent'::text THEN trade.sent
            ELSE trade.received
        END::bigint AS activity_value,
    '/cardattack/tcdb-trades/'::text || s.canonical AS destination_path,
    jsonb_strip_nulls(jsonb_build_object('tradePartnerId', partner.id, 'tcdbUsername', partner.tcdb_username, 'sent', trade.sent, 'received', trade.received)) AS metadata
   FROM events s
 JOIN dojo.xp_milestone day ON day.event=s.event
 JOIN dojo.xp_trade x ON x.subject=s.id
 JOIN dojo.tcdb_trade trade ON trade.id=x.trade_pk
 JOIN dojo.tcdb_trade_partner partner ON partner.id=trade.trade_partner_id
 WHERE s.kind='trade' AND day.side IN ('sent','received')
UNION ALL
 SELECT s.occurred_on AS activity_date,
    'lcs_visit'::text AS activity_type,
    NULL::text AS activity_subtype,
    s.canonical AS source_id,
    s.display_name AS title,
    NULL::bigint AS activity_value,
    '/cardattack/lcs/'::text || s.canonical AS destination_path,
    jsonb_strip_nulls(jsonb_build_object('city', header.city, 'state', header.state, 'rating', h.score)) AS metadata
   FROM events s
 JOIN dojo.xp_shop header ON header.subject=s.id
 JOIN dojo.xp_visit day ON day.event=s.event
 LEFT JOIN dojo.xp_historical_score h ON h.subject=s.id AND h.source_table='lcs_header'
 AND h.source_id=header.legacy_id AND h.attribution='undated'
 WHERE s.kind='lcs'
UNION ALL
 SELECT s.occurred_on AS activity_date,
    'usps_visit'::text AS activity_type,
    NULL::text AS activity_subtype,
    s.canonical AS source_id,
    s.display_name AS title,
    NULL::bigint AS activity_value,
    '/cardattack/usps/'::text || s.canonical AS destination_path,
    jsonb_build_object('state', header.state, 'rating', h.score) AS metadata
   FROM events s
 JOIN dojo.xp_office header ON header.subject=s.id
 JOIN dojo.xp_postal day ON day.event=s.event
 LEFT JOIN dojo.xp_historical_score h ON h.subject=s.id AND h.source_table='usps_header'
 AND h.source_id=header.legacy_id AND h.attribution='undated'
 WHERE s.kind='usps'
UNION ALL
 SELECT s.occurred_on AS activity_date,
    'bricks_build'::text AS activity_type,
    header.subset AS activity_subtype,
    s.canonical AS source_id,
    s.display_name AS title,
    NULL::numeric AS activity_value,
    '/unclejimmy/bricks/'::text || s.canonical AS destination_path,
    jsonb_strip_nulls(jsonb_build_object('bags', day.bags, 'pieces', header.pieces)) AS metadata
   FROM events s
 JOIN dojo.xp_kit header ON header.subject=s.id
 JOIN dojo.xp_build day ON day.event=s.event
 WHERE s.kind='bricks'
UNION ALL
 SELECT snapshot.snapshot_date AS activity_date,
    'set_collector'::text AS activity_type,
    NULL::text AS activity_subtype,
    s.canonical AS source_id,
    s.display_name AS title,
    snapshot.cards_owned AS activity_value,
    '/cardattack/set-collector/'::text || s.canonical AS destination_path,
    jsonb_strip_nulls(jsonb_build_object('cardsOwned', snapshot.cards_owned, 'totalCards', header.total_cards, 'tradeId', snapshot.tcdb_trade_id)) AS metadata
   FROM active s
 JOIN dojo.xp_card_set x ON x.subject=s.id
 JOIN dojo.set_collector_header header ON header.id=x.header
 JOIN dojo.set_collector_snapshot snapshot ON snapshot.set_collector_header_id=x.header
 WHERE s.kind='sets'
UNION ALL
 SELECT d.published_on, 'review'::text, s.kind, s.canonical, coalesce(s.display_name,d.title),
 h.score,d.url,jsonb_strip_nulls(jsonb_build_object('reviewType',t.label,'rating',h.raw_score,'chronicleTitle',d.title))
 FROM dojo.xp_citation c
 JOIN active s ON s.id=c.subject
 JOIN dojo.review_type t ON t.slug=s.kind
 JOIN dojo.xp_passage p ON p.id=c.passage
 JOIN dojo.xp_document d ON d.id=p.document
 LEFT JOIN dojo.xp_historical_score h ON h.source_table='review_reference'
 AND h.source_id=c.reference_id AND h.subject=s.id
 WHERE p.verified AND d.status='published' AND d.published_on<=(now() AT TIME ZONE 'America/Chicago')::date
), live AS (
 SELECT activity_date,activity_type,activity_subtype,source_id,title,activity_value,destination_path,metadata
 FROM dojo.v_shaolin_site_activity
), missing AS (TABLE live EXCEPT ALL TABLE candidate),
extra AS (TABLE candidate EXCEPT ALL TABLE live)
SELECT current_setting('neon.branch_id') branch,
 (SELECT count(*) FROM live) live_rows,(SELECT count(*) FROM candidate) projected_rows,
 (SELECT count(*) FROM missing) missing_rows,(SELECT count(*) FROM extra) extra_rows;
