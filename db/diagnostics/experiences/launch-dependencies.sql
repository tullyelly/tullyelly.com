WITH RECURSIVE sources AS (
 SELECT c.oid,c.relname::text source FROM pg_class c
 WHERE c.relnamespace='dojo'::regnamespace AND c.relname IN ('bricks_day','bricks_header','lcs_day','lcs_header','review_reference','review_subject','review_type','set_collector_header','set_collector_snapshot','tcdb_trade','tcdb_trade_day','usps_day','usps_header')
), consumers(oid,source) AS (
 SELECT oid,source FROM sources
 UNION
 SELECT r.ev_class,c.source FROM consumers c JOIN pg_depend d ON d.refobjid=c.oid
 AND d.refclassid='pg_class'::regclass AND d.classid='pg_rewrite'::regclass
 JOIN pg_rewrite r ON r.oid=d.objid WHERE r.ev_class<>c.oid
), edges AS (
 SELECT DISTINCT source,'view' kind,n.nspname||'.'||c.relname target FROM consumers s
 JOIN pg_class c ON c.oid=s.oid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE c.relkind IN ('v','m')
 UNION
 SELECT source,'foreign_key',conrelid::regclass::text FROM sources JOIN pg_constraint k ON k.confrelid=sources.oid WHERE contype='f'
 UNION
 SELECT source,'trigger',tgfoid::regprocedure::text FROM sources JOIN pg_trigger ON tgrelid=sources.oid WHERE NOT tgisinternal
 UNION
 SELECT DISTINCT s.source,'routine',n.nspname||'.'||p.proname||'('||oidvectortypes(p.proargtypes)||')'
 FROM consumers s JOIN pg_class c ON c.oid=s.oid CROSS JOIN pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
 WHERE n.nspname NOT IN ('pg_catalog','information_schema') AND p.prokind IN ('f','p')
 AND p.prosrc ~* ('\m'||c.relname||'\M')
)
SELECT current_setting('neon.branch_id') branch,(SELECT count(*) FROM sources) source_count,
coalesce(jsonb_agg(jsonb_build_array(source,kind,target) ORDER BY source,kind,target),'[]'::jsonb) dependencies FROM edges;
