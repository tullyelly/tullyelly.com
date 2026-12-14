/** Offline canonical/ledger preparation. Never loads credentials or executes SQL. */
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { sqlRoutineBodyHashes } from "./sql-source";
import { prepare } from "../manual-migration.mjs";
const sha = (s: string) => createHash("sha256").update(s).digest("hex");
const source = readFileSync(
  "db/migrations/105_bricks_automation_boundary.sql",
  "utf8",
);
const definitions = [
  ...source.matchAll(
    /CREATE FUNCTION (automation_api|automation_private)\.(\w+)\([^]*?AS \$(\w+)\$([^]*?)\$\3\$;/g,
  ),
];
if (definitions.length !== 7)
  throw new Error("Function set changed; review SQL preparation");
let common = `DO $verify$\nBEGIN\n IF current_database()<>'tullyelly_db' OR current_setting('neon.branch_id',true) IS NULL OR current_setting('neon.branch_id',true) NOT IN ('br-crimson-fog-ae22ws22','br-withered-snow-aea0yck6') THEN RAISE EXCEPTION 'wrong target'; END IF;\n`;
for (const d of definitions)
  common += ` IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='${d[1]}' AND p.proname='${d[2]}' AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') IN (${sqlRoutineBodyHashes(
    d[4],
  )
    .map((hash) => `'${hash}'`)
    .join(
      ",",
    )}) AND p.prosecdef AND pg_get_userbyid(p.proowner)='bricks_routine_owner' AND p.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[]) THEN RAISE EXCEPTION 'routine definition/policy drift: ${d[1]}.${d[2]}'; END IF;\n`;
common += ` IF EXISTS(SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace CROSS JOIN LATERAL aclexplode(p.proacl) a WHERE n.nspname IN ('automation_api','automation_private') AND a.grantee=0) THEN RAISE EXCEPTION 'PUBLIC execute'; END IF;\nEND $verify$;\n`;
const disabled =
  common +
  `DO $disabled$ BEGIN\n IF EXISTS(SELECT 1 FROM automation_private.control WHERE read_enabled OR write_enabled) OR EXISTS(SELECT 1 FROM automation_private.client WHERE enabled OR can_read OR can_write) OR EXISTS(SELECT 1 FROM pg_roles WHERE rolname IN ('bricks_runtime_dev','bricks_runtime_prod') AND rolcanlogin) THEN RAISE EXCEPTION 'installation not disabled'; END IF;\nEND $disabled$;\n`;
const enrolled =
  common +
  `DO $enrolled$ DECLARE r name; BEGIN\n r:=CASE WHEN current_setting('neon.branch_id',true)='br-crimson-fog-ae22ws22' THEN 'bricks_runtime_dev' ELSE 'bricks_runtime_prod' END;\n IF cardinality(automation_private.issues_v1(r))<>0 OR NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname=r AND rolcanlogin) OR NOT EXISTS(SELECT 1 FROM automation_private.control WHERE singleton AND read_enabled AND write_enabled) OR NOT EXISTS(SELECT 1 FROM automation_private.client WHERE login=r AND actor_id='3139edc3-2957-4804-aabc-814070eab5d2'::uuid AND enabled AND can_read AND can_write AND expires_at>clock_timestamp()) THEN RAISE EXCEPTION 'enrollment/security mismatch'; END IF;\nEND $enrolled$;\n`;
writeFileSync("db/operations/105_assertions.sql", disabled);
writeFileSync("db/operations/106_assertions.sql", enrolled);
let enrollment = readFileSync(
  "db/migrations/106_bricks_runtime_enrollment.sql",
  "utf8",
);
const start = "-- BEGIN GENERATED PREDECESSOR CHECK\n",
  end = "-- END GENERATED PREDECESSOR CHECK\n";
const check =
  start +
  common +
  `DO $predecessor$ BEGIN IF NOT EXISTS(SELECT 1 FROM dojo.schema_migration WHERE filename='105_bricks_automation_boundary.sql' AND checksum='${sha(source)}' AND checksum_algorithm='sha256' AND status='applied') THEN RAISE EXCEPTION '105 checksum mismatch'; END IF; END $predecessor$;\n` +
  end;
if (enrollment.includes(start))
  enrollment =
    enrollment.slice(0, enrollment.indexOf(start)) +
    check +
    enrollment.slice(enrollment.indexOf(end) + end.length);
else
  enrollment = enrollment.replace(
    "CREATE TEMP TABLE old_database_permissions",
    check + "CREATE TEMP TABLE old_database_permissions",
  );
writeFileSync("db/migrations/106_bricks_runtime_enrollment.sql", enrollment);
prepare(
  "db/migrations/105_bricks_automation_boundary.sql",
  "db/operations/105_assertions.sql",
  "db/operations/105_record_applied.sql",
);
prepare(
  "db/migrations/106_bricks_runtime_enrollment.sql",
  "db/operations/106_assertions.sql",
  "db/operations/106_record_applied.sql",
);
console.log("Prepared two canonical/ledger packages offline; nothing applied.");
