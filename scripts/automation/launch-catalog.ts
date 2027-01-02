import { nativePolicySql } from "./catalog";

// Pin the code, security attributes and privilege edges, never business rows.
// Include both groups so a change of sibling authority requires fresh review.
export const launchCatalogSql = `WITH owners AS (
 SELECT oid,rolname,rolsuper,rolinherit,rolcreaterole,rolcreatedb,rolcanlogin,rolreplication,rolbypassrls,rolconfig
 FROM pg_roles WHERE rolname ~ '^(collections|experiences)_[a-z]+_owner$'
), namespaces AS (
 SELECT oid,nspname,nspowner,nspacl FROM pg_namespace
 WHERE nspname IN ('experiences_api','experiences_private','collections_api','collections_private','auth','dojo')
), routines AS (
 SELECT p.oid,p.pronamespace,p.proname,p.proargtypes::text,p.prorettype,p.proretset,p.proowner,p.prolang,
 p.prosecdef,p.prokind,p.provolatile,p.proparallel,p.proleakproof,p.proconfig,p.proacl,
 encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') body
 FROM pg_proc p JOIN namespaces n ON n.oid=p.pronamespace
), relations AS (
 SELECT c.oid,c.relowner,c.relname,c.relkind,c.relnamespace,c.relrowsecurity,c.relacl
 FROM pg_class c JOIN namespaces n ON n.oid=c.relnamespace
 WHERE c.relname LIKE 'xp#_%' ESCAPE '#' OR n.nspname IN ('experiences_private','collections_private')
 OR EXISTS(SELECT FROM aclexplode(c.relacl) a JOIN owners o ON o.oid=a.grantee)
 OR EXISTS(SELECT FROM pg_attribute t CROSS JOIN LATERAL aclexplode(t.attacl) a JOIN owners o ON o.oid=a.grantee
 WHERE t.attrelid=c.oid AND t.attacl IS NOT NULL)
), columns AS (
 SELECT attrelid,attnum,attname,atttypid,attacl,attnotnull,attidentity,attgenerated
 FROM pg_attribute JOIN relations ON oid=attrelid WHERE attnum>0 AND NOT attisdropped
), triggers AS (
 SELECT tgrelid,tgname,tgfoid,tgenabled,encode(tgargs,'hex') args,tgtype
 FROM pg_trigger t JOIN relations r ON r.oid=t.tgrelid WHERE NOT t.tgisinternal
)
SELECT encode(sha256(convert_to(jsonb_build_array(
 (SELECT jsonb_agg(o ORDER BY oid) FROM owners o),
 (SELECT jsonb_agg(n ORDER BY oid) FROM namespaces n),
 (SELECT jsonb_agg(p ORDER BY oid) FROM routines p),
 (SELECT jsonb_agg(r ORDER BY oid) FROM relations r),
 (SELECT jsonb_agg(c ORDER BY attrelid,attnum) FROM columns c),
 (SELECT jsonb_agg(t ORDER BY tgrelid,tgname) FROM triggers t)
 )::text,'UTF8')),'hex') AS catalog, (${nativePolicySql}) AS native`;
