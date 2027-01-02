// Render a single read-only projection. Existing IDs survive, new IDs exist only
// within this SELECT. Constraint enforcement remains the owner transaction's job.
import { readFileSync } from "node:fs";
import { hash } from "./manual-migration.mjs";
const sql = readFileSync("db/migrations/139_experience_catchup.sql", "utf8");
if (
  hash(sql) !==
  "387cdbd166abe7885737ed37553e8e4b9fa508d53a6887335aa4fce8c8a89c7c"
)
  throw Error("Unexpected migration");
const parity = readFileSync("db/diagnostics/experiences/reconcile.sql", "utf8")
  .split("SET LOCAL TIME ZONE 'UTC';\n")[1]
  .split(";")[0];
if (
  !sql.includes(parity) ||
  (parity.match(/ AS differences/g) ?? []).length !== 27
)
  throw Error("Parity check drift");
const tables = new Set();
const ctes = [];
function mapped(select) {
  return select.replace(/dojo\.(xp_\w+)/g, (match, name) =>
    tables.has(name) ? name : match,
  );
}
for (const [, name, column, value, condition] of sql.matchAll(
  /UPDATE dojo\.(xp_\w+) SET (\w+)='([a-f0-9]+)'\n WHERE ([^;]+);/g,
)) {
  const fields =
    name === "xp_document"
      ? "id,slug,url,title,published_on,status"
      : "slug,kind,token,external_key,ordinal,section_hash,first_byte,end_byte";
  ctes.push(
    `${name} AS (SELECT ${fields},CASE WHEN ${condition} THEN '${value}' ELSE ${column} END AS ${column} FROM dojo.${name})`,
  );
  tables.add(name);
}
for (const [, name, cols, select] of sql.matchAll(
  /INSERT INTO dojo\.(xp_\w+) \(([^)]+)\)\n(SELECT [^;]+)\nON CONFLICT DO NOTHING;/g,
)) {
  const id = name === "xp_subject" || name === "xp_event";
  ctes.push(`${name} AS MATERIALIZED (
 SELECT ${id ? "id," : ""}${cols} FROM dojo.${name}
 UNION ALL SELECT ${id ? "gen_random_uuid()," : ""}delta.* FROM (
 ${mapped(select)}
 EXCEPT SELECT ${cols} FROM dojo.${name}
 ) delta)`);
  tables.add(name);
}
if (tables.size !== 21) throw Error("Incomplete projection");
const preview = `WITH ${ctes.join(",\n")}
SELECT current_setting('neon.branch_id') AS branch, current_setting('TimeZone') AS timezone,
 (SELECT count(*) FROM xp_origin)-(SELECT count(*) FROM dojo.xp_origin) AS additions,
 count(*) AS checks,jsonb_object_agg(relation_name,differences) FILTER(WHERE differences<>0) AS drift
 FROM (${mapped(parity)}) comparison`;
if (
  /;|\b(UPDATE|DELETE|INSERT|COMMIT|ALTER|DROP|GRANT|CALL|COPY|LOCK)\b/i.test(
    preview.replace(/'([^']|'')*'/g, ""),
  )
)
  throw Error("Expected SELECT only");
console.log(preview);
