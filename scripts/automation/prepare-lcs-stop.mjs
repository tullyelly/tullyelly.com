// Offline only. Prepare a reviewed forward pair for an observed active dev approval.
import { readFileSync, readdirSync, existsSync, writeFileSync } from "node:fs";
import { hash, prepare } from "../manual-migration.mjs";
const [approvedAt, ...rest] = process.argv.slice(2);
if (
  rest.length ||
  !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{6}Z$/.test(approvedAt) ||
  !Number.isFinite(Date.parse(approvedAt))
)
  throw Error("Expected exact UTC approval time from health");
const n =
  1 +
  Math.max(
    ...readdirSync("db/migrations").map((f) =>
      Number(f.match(/^(\d{3})_/)?.[1] ?? 0),
    ),
  );
if (n < 131 || n > 999) throw Error("Check migration history");
const canonical = "db/migrations/" + n + "_disable_lcs.sql",
  assertions = "db/operations/" + n + "_assertions.sql",
  ledger = "db/operations/" + n + "_record_applied.sql";
if (
  [canonical, ledger, assertions, ledger.replace(".sql", ".json")].some((f) =>
    existsSync(f),
  )
)
  throw Error("Occupied output");
const target = `SET LOCAL search_path=pg_catalog,pg_temp;
DO $target$ BEGIN
 IF current_database()<>'tullyelly_db' OR current_user<>'tullyelly_admin'
 OR current_setting('neon.branch_id',true) IS DISTINCT FROM 'br-crimson-fog-ae22ws22'
 OR NOT EXISTS(SELECT FROM dojo.schema_migration WHERE filename='130_experiences_group.sql' AND status='applied' AND error_message IS NULL AND checksum='${hash(readFileSync("db/migrations/130_experiences_group.sql"))}')
 THEN RAISE EXCEPTION 'Check target and grouped enrollment'; END IF;
END $target$;`;
const effects = `${target}
DO $stopped$ BEGIN
 IF NOT EXISTS(SELECT FROM experiences_private.operation WHERE operation='card.lcs.save.v1' AND NOT enabled AND approval IS NULL AND approved_at IS NULL)
 THEN RAISE EXCEPTION 'LCS stop unverified'; END IF;
END $stopped$;
`;
const sql = `BEGIN;
SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='30s';
SELECT pg_advisory_xact_lock(hashtextextended('cipher:schema-migrations',0));
${target}
DO $stop$ BEGIN
 IF EXISTS(SELECT FROM dojo.schema_migration WHERE filename LIKE '${n}%') THEN RAISE EXCEPTION 'Occupied migration'; END IF;
 UPDATE experiences_private.operation SET enabled=false,approval=NULL,approved_at=NULL
 WHERE operation='card.lcs.save.v1' AND enabled AND approved_at='${approvedAt}'::timestamptz;
 IF NOT FOUND THEN RAISE EXCEPTION 'Reconcile changed approval'; END IF;
END $stop$;
${effects}COMMIT;
`;
writeFileSync(canonical, sql, { flag: "wx" });
writeFileSync(assertions, effects, { flag: "wx" });
prepare(canonical, assertions, ledger);
prepare(canonical, assertions, ledger, { check: true });
console.log(canonical, ledger);
