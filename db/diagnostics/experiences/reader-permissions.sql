WITH RECURSIVE required(oid) AS (
 SELECT oid FROM pg_class WHERE relnamespace='dojo'::regnamespace AND
 (relname IN ('xp_citation','xp_document','xp_passage','xp_historical_score','xp_subject')
 OR (relkind='v' AND starts_with(relname,'v_experience_')))
 UNION
 SELECT d.refobjid FROM required r JOIN pg_rewrite w ON w.ev_class=r.oid
 JOIN pg_depend d ON d.classid='pg_rewrite'::regclass AND d.objid=w.oid
 WHERE d.refclassid='pg_class'::regclass AND d.refobjid<>r.oid
), readers AS (
 SELECT oid FROM pg_roles WHERE rolcanlogin AND has_schema_privilege(oid,'dojo','USAGE')
 AND has_table_privilege(oid,'dojo.v_shaolin_release_activity','SELECT')
 AND has_table_privilege(oid,'dojo.lcs_header','SELECT')
 AND has_table_privilege(oid,'dojo.usps_header','SELECT')
)
SELECT current_setting('neon.branch_id') branch,(SELECT count(*) FROM readers) eligible,
 (SELECT count(*) FROM required) relations,
 (SELECT count(*) FROM readers r CROSS JOIN required t WHERE NOT has_table_privilege(r.oid,t.oid,'SELECT')) missing_permissions;
