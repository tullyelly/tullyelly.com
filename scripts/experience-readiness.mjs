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
console.log(`WITH expected(filename,operation,checksum,lf,crlf,receipts) AS (VALUES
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
 AND NOT EXISTS (SELECT FROM aclexplode(p.proacl) WHERE grantee<>p.proowner),false) routine
FROM expected x LEFT JOIN dojo.schema_migration m ON m.filename=x.filename
LEFT JOIN pg_proc p ON p.oid=to_regprocedure('dojo.xp_'||x.operation||'_save_v1(uuid,jsonb,text)'))
SELECT current_database() AS db,current_setting('neon.branch_id') AS branch,
 jsonb_object_agg(operation,jsonb_build_array(ledger,routine,receipts)) AS results,
 (SELECT count(*) FROM pg_class c WHERE relnamespace='dojo'::regnamespace AND left(relname,3)='xp_' AND
 (relowner<>'tullyelly_admin'::regrole OR EXISTS(SELECT FROM aclexplode(c.relacl) WHERE grantee<>c.relowner)
 OR EXISTS(SELECT FROM pg_attribute WHERE attrelid=c.oid AND attacl IS NOT NULL))) unexpected_relations
FROM checks;`);
