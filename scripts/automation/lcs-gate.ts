import type { DatabaseSession } from "./engine";
import { z } from "zod";

import {
  nativePolicySql,
  ownerNativePolicySql,
  definerDependencySql,
} from "./catalog";

// Development only. Include all dojo/auth routines, even inaccessible ones.
const nativePin =
  "793a79a611960fa551d8656758b301abc72585a663c1b19162a33fe9a4a6b319";
const dependencyPin =
  "79b70b384787d90c70a3985bc4dbb00ac7a72b95fbd11c6ee02b74e546a836cd";
const ownerPolicy = (sql: string) =>
  sql.replaceAll("bricks_routine_owner", "xp_lcs_owner");
// Fixed development-only checks in addition to the caller's protected host policy.
export const lcsCatalog = `WITH expected(signature,lf,crlf) AS (VALUES
 ('xp_lcs_private.authorize_v1()','41a928e6025526d01183c12c4805a9b25681658b62eda562bd7136870b0f319c','9751291179bdf94ed691d7f5700248f68094722ee8181c5b6fab21fa76f4c24f'),
 ('xp_lcs_api.health_v1()','838f07da357f9f0ffea06b872f28d822b985eb15892ff264d558544f7ab6a7ec','e59c6f77e4d1f5e96d4bed8f121feaa67ed1dfa947432d5596a4f592ba1fd531'),
 ('xp_lcs_api.commit_check_v1(uuid,text)','c7dd4827ce46920fca4e0ad4528070c7f74aae59d8d30cfeae3199ffdb9b8b61','6b5dc4dcbb3f1f607685731032dc2f9190d9eeb3f84fcc2abbf9a39202803bc6'),
 ('xp_lcs_api.save_v1(uuid,jsonb,text)','80d9ff9de583c7209f38df19a8b4b278bfc496ecb066ad7eace46f2c6f8264c2','6598001520ca67f8221609743e80abad69577aec77e5deab5db9a1b5e0cb3361'),
 ('xp_lcs_api.read_v1(uuid,jsonb)','ea00a821ec1b02e3387b2a0fb38c9c7ce4a207bb23ce963bc1fe997e9cf85324','114c88d0ae89799465e8ae1a69a4c394501e48bcf93ea52ced4f6b94c51d0deb'),
 ('dojo.xp_lcs_save_v1(uuid,jsonb,text)','2c12824c57f6c048398f8bd67f8d12b3bdc2928a6935f2849c6c019423ddbd75','f80caccc44a5b94ec42256c756b185ae23652af81141ce1628933ab7fa225c9a')
), actual AS (
 SELECT n.nspname||'.'||p.proname||'('||replace(pg_catalog.oidvectortypes(p.proargtypes),' ','')||')' signature,
 p.provolatile,p.proparallel,p.proleakproof,p.prokind,p.oid,p.proowner,p.prosecdef,p.proconfig,p.proacl, p.prolang,n.nspname,encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') AS digest
 FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace
 WHERE n.nspname IN ('xp_lcs_api','xp_lcs_private') OR (n.nspname='dojo' AND p.proname='xp_lcs_save_v1')
)
SELECT current_setting('neon.branch_id',true)='br-crimson-fog-ae22ws22'
 AND current_database()='tullyelly_db' AND session_user='xp_lcs_runtime_dev' AND current_user=session_user
 AND NOT has_schema_privilege(current_user,'dojo','USAGE')
 AND NOT has_schema_privilege(current_user,'xp_lcs_private','USAGE')
 AND NOT has_schema_privilege(current_user,'xp_lcs_api','CREATE')
 AND EXISTS(SELECT FROM pg_catalog.pg_roles WHERE rolname=session_user AND rolcanlogin
 AND NOT (rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls OR rolinherit))
 AND NOT EXISTS(SELECT FROM pg_catalog.pg_auth_members WHERE member=current_user::regrole)
 AND (${nativePolicySql})='${nativePin}'
 AND (${ownerPolicy(ownerNativePolicySql)})='${nativePin}'
 AND (${ownerPolicy(definerDependencySql)})='${dependencyPin}'
 AND EXISTS(SELECT FROM pg_catalog.pg_roles WHERE rolname='xp_lcs_owner'
 AND NOT (rolcanlogin OR rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls OR rolinherit))
 AND NOT EXISTS(SELECT FROM pg_catalog.pg_auth_members WHERE member='xp_lcs_owner'::regrole)
 AND count(*)=6 AND count(a.oid)=6 AND count(e.signature)=6
 AND bool_and(a.digest IN (e.lf,e.crlf) AND a.prosecdef=(a.nspname<>'dojo')
 AND a.proowner=CASE WHEN a.nspname='dojo' THEN 'tullyelly_admin'::regrole ELSE 'xp_lcs_owner'::regrole END
 AND a.proconfig IS NOT DISTINCT FROM ARRAY['search_path=pg_catalog, pg_temp']
 AND a.provolatile='v' AND a.proparallel='u' AND NOT a.proleakproof AND a.prokind='f'
 AND a.prolang=(SELECT oid FROM pg_catalog.pg_language WHERE lanname='plpgsql')
 AND a.proacl IS NOT NULL AND has_function_privilege(current_user,a.oid,'EXECUTE')=(a.nspname='xp_lcs_api')
 AND NOT EXISTS(SELECT FROM aclexplode(a.proacl) acl WHERE acl.grantee<>a.proowner AND
 (acl.is_grantable OR CASE a.nspname WHEN 'xp_lcs_api' THEN acl.grantee<>current_user::regrole
 WHEN 'dojo' THEN acl.grantee<>'xp_lcs_owner'::regrole ELSE true END))) AS verified
 FROM expected e FULL JOIN actual a USING(signature)`;
const health = z.strictObject({
  operation: z.literal("card.lcs.save.v1"),
  database: z.literal("tullyelly_db"),
  branch: z.literal("br-crimson-fog-ae22ws22"),
  login: z.literal("xp_lcs_runtime_dev"),
  enabled: z.literal(true),
  expiresAt: z.iso.datetime({ offset: true }),
});
export async function requireLcsReady(db: DatabaseSession) {
  if ((await db.query(lcsCatalog)).rows[0]?.verified !== true)
    throw Error("LCS_POLICY_MISMATCH");
  const state = health.safeParse(
    (await db.query("SELECT xp_lcs_api.health_v1() AS result")).rows[0]?.result,
  );
  if (!state.success || !(Date.parse(state.data.expiresAt) > Date.now()))
    throw Error("LCS_DISABLED");
}
export async function requireLcsCommit(
  db: DatabaseSession,
  id: string,
  fingerprint: string,
) {
  await requireLcsReady(db);
  if (
    (
      await db.query(
        "SELECT xp_lcs_api.commit_check_v1($1::uuid,$2::text) AS allowed",
        [id, fingerprint],
      )
    ).rows[0]?.allowed !== true
  )
    throw Error("LCS_COMMIT_DENIED");
}
