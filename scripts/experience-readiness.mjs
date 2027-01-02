// Print a read-only catalog comparison. Never opens a connection or invokes a writer.
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
const digest = (s) => createHash("sha256").update(s).digest("hex");
const read = (name) => readFileSync(name, "utf8").replaceAll("\r\n", "\n");
const names = [
  "lcs",
  "trade",
  "sets",
  "link",
  "meal",
  "antique",
  "postal",
  "play",
  "build",
  "listen",
];
const rows = names.map((name, i) => {
  const n = 114 + i;
  const file = `${n}_xp_${name}_save_v1.sql`;
  const source = read("db/migrations/" + file);
  const manifest = JSON.parse(read(`db/operations/${n}_record_applied.json`));
  const body = source.split("$save$");
  if (
    body.length !== 3 ||
    manifest.canonicalPath !== "db/migrations/" + file ||
    manifest.canonicalSha256 !== digest(source) ||
    manifest.ledgerSha256 !== digest(read(manifest.ledgerPath)) ||
    manifest.assertionsSha256 !== digest(read(manifest.assertionsPath))
  )
    throw Error("Unverified migration " + n);
  return `('${file}','${name}','${digest(source)}','${digest(body[1])}','${digest(body[1].replaceAll("\n", "\r\n"))}',(SELECT count(*) FROM dojo.xp_${name}_receipt))`;
});
const boundaryHash = digest(
  read("db/migrations/124_lcs_disabled_boundary.sql"),
);
const boundary = JSON.parse(read("db/operations/124_record_applied.json"));
if (
  boundary.canonicalSha256 !== boundaryHash ||
  boundary.assertionsSha256 !==
    digest(read("db/operations/124_assertions.sql")) ||
  boundary.ledgerSha256 !== digest(read("db/operations/124_record_applied.sql"))
)
  throw Error("Unverified LCS boundary");
const grants = [
  ...read("db/operations/124_assertions.sql").matchAll(
    /'(xp_[a-z_]+\.[a-z_]*:(?:INSERT|UPDATE|SELECT))'/g,
  ),
].map((m) => m[1]);
if (!grants.length) throw Error("Missing LCS dependency inventory");
const permissions = "ARRAY[" + grants.map((g) => "'" + g + "'").join(",") + "]";
console.log(`WITH rights AS (
 SELECT c.relname||'.:'||a.privilege_type AS item,a.grantee,a.grantor,a.is_grantable
 FROM pg_class c CROSS JOIN LATERAL aclexplode(c.relacl) a
 WHERE c.relnamespace='dojo'::regnamespace AND left(c.relname,3)='xp_' AND a.grantee<>c.relowner
 UNION ALL
 SELECT c.relname||'.'||t.attname||':'||a.privilege_type,a.grantee,a.grantor,a.is_grantable
 FROM pg_class c JOIN pg_attribute t ON t.attrelid=c.oid CROSS JOIN LATERAL aclexplode(t.attacl) a
 WHERE c.relnamespace='dojo'::regnamespace AND left(c.relname,3)='xp_'
) , boundary AS (
 SELECT EXISTS(SELECT FROM dojo.schema_migration WHERE filename='124_lcs_disabled_boundary.sql' AND checksum='${boundaryHash}' AND status='applied' AND checksum_algorithm='sha256' AND error_message IS NULL AND applied_at IS NOT NULL) AS recorded,
 to_regrole('xp_lcs_owner') AS owner_id
), expected(filename,operation,checksum,lf,crlf,receipts) AS (VALUES
${rows.join(",\n")}
), checks AS (
SELECT x.operation, x.receipts,
 coalesce(m.checksum=x.checksum AND m.status='applied' AND m.checksum_algorithm='sha256'
 AND m.applied_at IS NOT NULL AND m.error_message IS NULL AND NOT EXISTS (
 SELECT FROM dojo.schema_migration other WHERE left(other.filename,4)=left(x.filename,4) AND other.filename<>x.filename
 ),false) ledger,
 coalesce(encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') IN (x.lf,x.crlf)
 AND p.proowner='tullyelly_admin'::regrole AND NOT p.prosecdef
 AND p.proconfig=ARRAY['search_path=pg_catalog, pg_temp'] AND p.proacl IS NOT NULL
 AND CASE WHEN x.operation='lcs' AND b.recorded THEN
 b.owner_id IS NOT NULL AND EXISTS(SELECT FROM aclexplode(p.proacl) WHERE grantee=b.owner_id)
 AND NOT EXISTS(SELECT FROM aclexplode(p.proacl) WHERE grantee<>p.proowner AND (grantee<>b.owner_id OR is_grantable))
 ELSE NOT EXISTS(SELECT FROM aclexplode(p.proacl) WHERE grantee<>p.proowner) END,false) routine
FROM expected x CROSS JOIN boundary b LEFT JOIN dojo.schema_migration m ON m.filename=x.filename
LEFT JOIN pg_proc p ON p.oid=to_regprocedure('dojo.xp_'||x.operation||'_save_v1(uuid,jsonb,text)'))
SELECT current_database() AS db,current_setting('neon.branch_id') AS branch,
 jsonb_object_agg(operation,jsonb_build_array(ledger,routine,receipts)) AS results,
 (SELECT count(*) FROM pg_class c WHERE relnamespace='dojo'::regnamespace AND left(relname,3)='xp_' AND relowner<>'tullyelly_admin'::regrole) unexpected_owners,
 (SELECT CASE WHEN NOT recorded THEN (SELECT count(*) FROM rights)
 WHEN owner_id IS NOT NULL AND (SELECT coalesce(array_agg(item ORDER BY item COLLATE "C"),ARRAY[]::text[]) = ${permissions} AND bool_and(grantee=to_regrole('xp_lcs_owner') AND grantor='tullyelly_admin'::regrole AND NOT is_grantable) FROM rights) THEN 0 ELSE 1 END FROM boundary) AS unexpected_permissions,
 (SELECT recorded FROM boundary) AS boundary_recorded
FROM checks;`);
