-- Review inventory only. A mentioned table does not imply grant authority.
WITH functions AS (SELECT proname,prosrc FROM pg_proc WHERE pronamespace='dojo'::regnamespace AND proname ~ '^xp_(trade|sets|link|meal|antique|play|listen)_save_v1$'), targets AS (SELECT DISTINCT proname, (regexp_matches(prosrc,'dojo\.([a-z_0-9]+)','g'))[1] rel FROM functions), tables AS(SELECT proname,rel,c.oid,relrowsecurity FROM targets LEFT JOIN pg_class c ON c.relnamespace='dojo'::regnamespace AND c.relname=rel)
SELECT current_setting('neon.branch_id') branch,
(SELECT jsonb_object_agg(proname,body) FROM (
 SELECT proname,jsonb_build_object(
 'sha256',encode(sha256(convert_to(prosrc,'UTF8')),'hex'),
 'references',(SELECT jsonb_agg(rel ORDER BY rel) FROM tables t WHERE t.proname=f.proname),
 'inserts',(SELECT jsonb_agg(DISTINCT m[1] ORDER BY m[1]) FROM regexp_matches(prosrc,'INSERT\s+INTO\s+dojo\.([a-z_0-9]+)','gi') m),
 'updates',(SELECT jsonb_agg(DISTINCT m[1] ORDER BY m[1]) FROM regexp_matches(prosrc,'UPDATE\s+dojo\.([a-z_0-9]+)','gi') m)
 ) body FROM functions f) q) saves,
(SELECT jsonb_agg(jsonb_build_array(c.relname,tgname,tgenabled,pg_get_triggerdef(g.oid,true),p.proname,p.prosecdef,
 pg_get_userbyid(p.proowner),encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')) ORDER BY c.relname,tgname)
 FROM pg_trigger g JOIN pg_class c ON c.oid=g.tgrelid JOIN pg_proc p ON p.oid=g.tgfoid
 WHERE NOT g.tgisinternal AND c.oid IN (SELECT oid FROM tables)) triggers,
(SELECT jsonb_agg(jsonb_build_array(rel,attname,attidentity,seq) ORDER BY rel,attname)
 FROM (SELECT DISTINCT t.rel,a.attname,a.attidentity,CASE WHEN a.attnum>0 AND NOT a.attisdropped THEN pg_get_serial_sequence('dojo.'||t.rel,a.attname) END seq
 FROM tables t JOIN pg_attribute a ON a.attrelid=t.oid) q WHERE seq IS NOT NULL) sequences,
count(*) FILTER(WHERE oid IS NULL OR relrowsecurity) missing_or_rls FROM tables;
