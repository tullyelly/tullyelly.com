-- WU-1663. Return aggregate impact only. No row content or personal identifiers.
WITH legacy AS (
 SELECT 'lcs' kind, 'lcs_day' src, d.id::bigint source_id, h.lcs_slug canonical,
        d.visit_date event_on, NULL::text side
 FROM dojo.lcs_day d JOIN dojo.lcs_header h ON h.id=d.lcs_header_id
 UNION ALL
 SELECT 'usps','usps_day',d.id,h.city_slug,d.visit_date,NULL
 FROM dojo.usps_day d JOIN dojo.usps_header h ON h.id=d.usps_header_id
 UNION ALL
 SELECT 'trade','tcdb_trade_day',d.id,h.trade_id,d.trade_date,d.side
 FROM dojo.tcdb_trade_day d JOIN dojo.tcdb_trade h ON h.trade_id=d.trade_id
 WHERE d.side IN ('sent','received')
 UNION ALL
 SELECT 'bricks','bricks_day',d.id,h.lego_id,d.build_date,NULL
 FROM dojo.bricks_day d JOIN dojo.bricks_header h ON h.id=d.bricks_header_id
), mapped AS (
 SELECT s.kind,e.source_table src,e.source_id,s.canonical,e.occurred_on event_on,m.side,
        s.public AND e.public AND s.retired_at IS NULL AND e.withdrawn_at IS NULL visible
 FROM dojo.xp_event e JOIN dojo.xp_subject s ON s.id=e.subject
 LEFT JOIN dojo.xp_milestone m ON m.event=e.id
 WHERE s.kind IN ('lcs','usps','trade','bricks')
 AND (s.kind<>'trade' OR m.side IN ('sent','received'))
), totals AS (
 SELECT kind,count(*) legacy_rows,count(DISTINCT canonical) active_subjects,
        count(*)-count(DISTINCT (canonical,event_on,side)) repeated_days FROM legacy GROUP BY kind
), coverage AS (
 SELECT l.kind,count(m.source_id) matching,count(*) FILTER(WHERE m.visible) visible
 FROM legacy l LEFT JOIN mapped m ON
 (l.kind,l.src,l.source_id,l.canonical,l.event_on)=(m.kind,m.src,m.source_id,m.canonical,m.event_on)
 AND l.side IS NOT DISTINCT FROM m.side
 GROUP BY l.kind
)
SELECT current_setting('neon.branch_id') branch,current_database() db,
 jsonb_object_agg(t.kind,jsonb_build_object('legacy',t.legacy_rows,'active_subjects',t.active_subjects,
 'repeated_days',t.repeated_days,'matching',coalesce(c.matching,0),'visible',coalesce(c.visible,0))) impact,
 (SELECT jsonb_object_agg(activity_type,n) FROM (
   SELECT activity_type,count(*) n FROM dojo.v_shaolin_site_activity GROUP BY activity_type
 ) activity) site_rows,
 (SELECT count(*) FROM dojo.xp_set_change) set_changes,
 (SELECT count(*) FROM dojo.xp_set_allocation) set_allocations,
 (SELECT count(*) FROM mapped WHERE source_id IS NULL AND visible) public_native_events,
 (SELECT count(*) FROM dojo.xp_subject WHERE public AND retired_at IS NULL) public_subjects,
 (SELECT count(*) FROM dojo.xp_revision WHERE public AND NOT withdrawn) public_revision_rows
 FROM totals t LEFT JOIN coverage c USING(kind);
