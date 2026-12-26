/** Approved routine source variants for Unix checkout / Windows DataGrip transfer.
 * Only whole-body LF or CRLF encodings are accepted; no whitespace/code stripping.
 * Existing unrelated trigger policies retain their single exact byte hash.
 */
import { createHash } from "node:crypto";
export function sqlRoutineBodyHashes(body: string): [string, string] {
  const lf = body.replace(/\r\n/g, "\n");
  const hash = (value: string) =>
    createHash("sha256").update(value).digest("hex");
  return [hash(lf), hash(lf.replace(/\n/g, "\r\n"))];
}

/** Offline routine/ledger pins for the two actual fixed operation namespaces. */
export function routinePolicies(sql: string, domain: "bricks" | "cardattack") {
  const namespaces =
    domain === "bricks"
      ? ["automation_api", "automation_private"]
      : ["cardattack_api", "cardattack_private"];
  const oids: Record<string, number> = {
    text: 25,
    name: 19,
    boolean: 16,
    jsonb: 3802,
    uuid: 2950,
    date: 1082,
    "text[]": 1009,
  };
  const result = new Map<
    string,
    {
      schema: string;
      name: string;
      bodySha: string;
      bodyCrlfSha: string;
      args: string;
      returns: number;
      owner: string;
      definer: boolean;
      config: string[];
    }
  >();
  for (const m of sql.matchAll(
    /CREATE (?:OR REPLACE )?FUNCTION (\w+)\.(\w+)\(([^)]*)\) RETURNS ([\w\[\]]+)\s+LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS \$(\w+)\$([\s\S]*?)\$\5\$;/g,
  )) {
    if (!namespaces.includes(m[1])) continue;
    const hashes = sqlRoutineBodyHashes(m[6]);
    const args = m[3].trim()
      ? m[3]
          .split(",")
          .map((p) => {
            const oid = oids[p.trim().split(/\s+/)[1]];
            if (!oid) throw new Error("Unreviewed argument type");
            return oid;
          })
          .join(" ")
      : "";
    if (!oids[m[4]]) throw new Error("Unreviewed return type");
    result.set(`${m[1]}.${m[2]}`, {
      schema: m[1],
      name: m[2],
      bodySha: hashes[0],
      bodyCrlfSha: hashes[1],
      args,
      returns: oids[m[4]],
      owner: `${domain}_routine_owner`,
      definer: true,
      config: ["search_path=pg_catalog, pg_temp"],
    });
  }
  return [...result.values()];
}

export function routineAssertions(
  sql: string,
  domain: "bricks" | "cardattack",
  count: number,
) {
  const definitions = routinePolicies(sql, domain);
  if (definitions.length !== count)
    throw new Error("Unexpected fixed routine surface");
  const ns =
    domain === "bricks"
      ? "'automation_api','automation_private'"
      : "'cardattack_api','cardattack_private'";
  return (
    `DO $routines$ BEGIN\n` +
    definitions
      .map(
        (d) =>
          ` IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='${d.schema}' AND proc.proname='${d.name}' AND proc.proargtypes::text='${d.args}' AND proc.prorettype=${d.returns} AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('${d.bodySha}','${d.bodyCrlfSha}') AND pg_get_userbyid(proc.proowner)='${d.owner}' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: ${d.schema}.${d.name}'; END IF;\n`,
      )
      .join("") +
    ` IF (SELECT count(*) FROM pg_proc proc JOIN pg_namespace namespace ON namespace.oid=proc.pronamespace WHERE namespace.nspname IN (${ns}))<>${count} OR EXISTS(SELECT 1 FROM pg_proc proc JOIN pg_namespace namespace ON namespace.oid=proc.pronamespace CROSS JOIN LATERAL aclexplode(coalesce(proc.proacl,acldefault('f',proc.proowner))) acl WHERE namespace.nspname IN (${ns}) AND acl.grantee=0) THEN RAISE EXCEPTION 'routine surface drift'; END IF;\nEND $routines$;\n`
  );
}
