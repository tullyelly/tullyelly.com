// Catalog inventory only. Never infer authorization from routine presence.
import { launchGroups } from "./launch-groups";
const expected = Object.entries(launchGroups).flatMap(([group, names]) =>
  names.map((op) => `('${group}','${op.split(".")[1]}')`),
);
console.log(`WITH operations(g,op) AS (VALUES ${expected.join(",")}),
methods(method,args) AS (VALUES ('ready',''),('save','uuid, jsonb, text'),('commit','uuid, text'),('read','uuid, jsonb')),
inventory AS (
SELECT g,op,count(p.oid) installed,
count(*) FILTER(WHERE p.prosecdef AND pg_get_userbyid(p.proowner)=g||'_'||op||'_owner'
AND p.proconfig=ARRAY['search_path=pg_catalog, pg_temp']
AND oidvectortypes(p.proargtypes)=args AND p.prokind='f') matching
FROM operations CROSS JOIN methods
LEFT JOIN pg_namespace n ON n.nspname=g||'_api'
LEFT JOIN pg_proc p ON p.pronamespace=n.oid AND p.proname=op||'_'||method||'_v1'
GROUP BY g,op)
SELECT current_setting('neon.branch_id') branch,g,
jsonb_object_agg(op,ARRAY[installed,matching]) methods,
(SELECT rolcanlogin FROM pg_roles WHERE rolname=g||'_runtime_'||
CASE current_setting('neon.branch_id') WHEN 'br-crimson-fog-ae22ws22' THEN 'dev' WHEN 'br-withered-snow-aea0yck6' THEN 'prod' END) login
FROM inventory GROUP BY g ORDER BY g;`);
