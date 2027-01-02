// Emit a single read-only query for the owner-operated 139 pair.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
const manifest = JSON.parse(
  readFileSync("db/operations/139_record_applied.json", "utf8"),
);
function checked(key) {
  const file = readFileSync(manifest[key + "Path"], "utf8");
  if (
    createHash("sha256").update(file).digest("hex") !== manifest[key + "Sha256"]
  )
    throw Error("Unreviewed " + key);
  return file;
}
checked("canonical");
checked("ledger");
const sql = checked("assertions");
function between(start, end) {
  const parts = sql.split(start);
  if (parts.length !== 2 || !parts[1].includes(end))
    throw Error("Assertion layout changed");
  return parts[1].split(end)[0];
}
const history = between(
  "IF EXISTS(WITH expected",
  " THEN RAISE EXCEPTION 'Unexpected migration history'",
)
  .trim()
  .slice(0, -1);
const closed = between(
  " IF (SELECT count(*) FROM experiences_private.enrollment",
  " THEN RAISE EXCEPTION 'Expected closed",
);
const parity = between(" INTO failed FROM (", " ) checks WHERE differences<>0");
if (
  process.argv.length === 3 &&
  ["--public", "--links", "--readers", "--trades", "--delta"].includes(
    process.argv[2],
  )
) {
  process.stdout.write(
    execFileSync("/usr/bin/python3", [
      "-I",
      "-B",
      process.argv[2] === "--delta"
        ? "scripts/experience-set-150.py"
        : process.argv[2] === "--trades"
          ? "scripts/experience-trade-readers-149.py"
          : process.argv[2] === "--readers"
            ? "scripts/experience-readers-148.py"
            : process.argv[2] === "--links"
              ? "scripts/experience-links-147.py"
              : "scripts/experience-public-146.py",
      "--after",
    ]),
  );
} else if (process.argv.length === 3 && process.argv[2] === "--access") {
  const profile = execFileSync(
    "/usr/bin/python3",
    ["-I", "-B", "scripts/group-access-145.py", "--after"],
    { encoding: "utf8" },
  )
    .trim()
    .replace(/;$/, "");
  console.log(`WITH profile AS (${profile}),comparisons AS (${parity})
 SELECT profile.*, counts.* FROM profile CROSS JOIN
 (SELECT count(*) comparisons,jsonb_object_agg(relation_name,differences) FILTER(WHERE differences<>0) drift FROM comparisons) counts;`);
} else if (process.argv.length !== 2) throw Error("Unknown inspection profile");
else
  console.log(`WITH checks AS (${parity})
SELECT current_setting('neon.branch_id') branch,
NOT EXISTS(WITH expected${history}) AS predecessors_match,
(SELECT count(*)=1 AND bool_and(filename='139_experience_catchup.sql'
 AND checksum IS NOT DISTINCT FROM '${manifest.canonicalSha256}'
 AND checksum_algorithm IS NOT DISTINCT FROM 'sha256'
 AND status IS NOT DISTINCT FROM 'applied' AND applied_at IS NOT NULL AND error_message IS NULL)
 FROM dojo.schema_migration WHERE filename LIKE '139%') AS recorded,
NOT ((SELECT count(*) FROM experiences_private.enrollment${closed}) AS closed,
count(*) AS comparisons,
jsonb_object_agg(relation_name,differences) FILTER(WHERE differences<>0) AS drift FROM checks;`);
