/** Print a read-only inventory. Never invoke a protected operation or generate trusted pins. */
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import {
  definerDependencySql,
  cardattackDefinerDependencySql,
  nativePolicySql,
  ownerNativePolicySql,
} from "./catalog";
const digest = (s: string) => createHash("sha256").update(s).digest("hex");
const expected = Array.from({ length: 10 }, (_, i) => {
  const meta = JSON.parse(
    readFileSync(`db/operations/${114 + i}_record_applied.json`, "utf8"),
  );
  const sql = readFileSync(meta.canonicalPath, "utf8").replaceAll("\r\n", "\n");
  const name = /CREATE FUNCTION dojo\.(xp_[a-z]+_save_v1)\(/.exec(sql)?.[1];
  const body = sql.split("$save$")[1];
  if (!body || !name || digest(sql) !== meta.canonicalSha256)
    throw Error("Unexpected capture source");
  return `('${name}','${digest(body)}','${digest(body.replaceAll("\n", "\r\n"))}')`;
}).join(",\n");
const old = JSON.parse(
  readFileSync("deployment/bricks/definer-pins.json", "utf8"),
).production;
if (!/^[a-f0-9]{64}$/.test(old)) throw Error("Bad pin");
const baseline = (query: string) =>
  `(${query} AND NOT EXISTS (SELECT FROM matched m WHERE m.oid=p.oid))`;
console.log(`WITH expected(name,lf,crlf) AS (VALUES ${expected}),
matched AS (
SELECT p.oid FROM pg_catalog.pg_proc p JOIN expected e ON e.name=p.proname
WHERE p.pronamespace='dojo'::regnamespace AND p.proargtypes::text='2950 3802 25'
AND p.prorettype='jsonb'::regtype AND NOT p.prosecdef AND p.proowner='tullyelly_admin'::regrole
AND p.proconfig=ARRAY['search_path=pg_catalog, pg_temp']
AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') IN (e.lf,e.crlf)
AND p.proacl IS NOT NULL AND NOT EXISTS (SELECT FROM aclexplode(p.proacl) a WHERE a.grantee<>p.proowner
 AND NOT (e.name='xp_lcs_save_v1' AND a.grantee='xp_lcs_owner'::regrole AND NOT a.is_grantable)))
SELECT current_setting('neon.branch_id',true) branch,current_database() db,
(SELECT count(*) FROM matched) reviewed,
(SELECT count(*) FROM pg_proc WHERE oid IN ('automation_private.issues_v1(name)'::regprocedure,'cardattack_private.issues_v1(name)'::regprocedure) AND strpos(prosrc,'${old}')>0) old_checks,
(${definerDependencySql}) bricks,(${cardattackDefinerDependencySql}) membership,
${baseline(definerDependencySql)}='${old}' bricks_remainder,
${baseline(cardattackDefinerDependencySql)}='${old}' membership_remainder,
(${definerDependencySql.replaceAll("bricks_routine_owner", "xp_lcs_owner")}) lcs,
(${ownerNativePolicySql.replaceAll("bricks_routine_owner", "xp_lcs_owner")}) owner_native,
(${nativePolicySql.replace("session_user", "CASE current_setting('neon.branch_id',true) WHEN 'br-crimson-fog-ae22ws22' THEN 'xp_lcs_runtime_dev' ELSE 'xp_lcs_runtime_prod' END")}) runtime_native;`);
