-- Owner-only after 117. Filter by source_event or by family and snapshot.
WITH measures AS (
 SELECT 'set'::text AS family,m.id AS snapshot,m.set_collector_header_id AS owner_id,m.snapshot_date AS measured_on,
        m.cards_owned AS balance,a.batch
 FROM dojo.set_collector_snapshot m JOIN dojo.xp_set_allocation a ON a.snapshot=m.id
 UNION ALL
 SELECT 'homie'::text AS family,m.id AS snapshot,m.homie_id AS owner_id,m.ranking_at AS measured_on,
        m.card_count AS balance,a.batch
 FROM dojo.homie_tcdb_snapshot m JOIN dojo.xp_homie_allocation a ON a.snapshot=m.id
 UNION ALL
 SELECT 'clan'::text AS family,m.id AS snapshot,m.clan_id AS owner_id,m.ranking_at AS measured_on,
        m.card_count AS balance,a.batch
 FROM dojo.clan_tcdb_snapshot m JOIN dojo.xp_clan_allocation a ON a.snapshot=m.id
 UNION ALL
 SELECT 'category'::text AS family,m.id AS snapshot,m.category_id AS owner_id,m.measured_on AS measured_on,
        m.card_count AS balance,a.batch
 FROM dojo.card_category_snapshot m JOIN dojo.xp_category_allocation a ON a.snapshot=m.id
)
SELECT m.*,b.assigned,l.id AS lot_id,l.external_kind,
       CASE WHEN b.sorting_confirmed THEN b.sorted_on END AS sorted_on,
       e.id AS source_event,e.subject AS source_subject,coalesce(e.occurred_on,l.external_day) AS acquired_on
FROM measures m JOIN dojo.xp_batch b ON b.id=m.batch
JOIN dojo.xp_lot l ON l.id=b.lot
LEFT JOIN dojo.xp_event e ON e.id=coalesce(l.visit,l.receipt)
WHERE e.withdrawn_at IS NULL
ORDER BY measured_on,family,snapshot,lot_id;
