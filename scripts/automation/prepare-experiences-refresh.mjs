// Offline only. A new, reviewed slot for each refresh, never a replay.
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { hash, prepare } from "../manual-migration.mjs";
const base = readFileSync("db/operations/134_assertions.sql", "utf8");
if (
  hash(base) !==
  "83ab42c3d868f9888d8bd5a3f0353e0d11aa8889f20d40a1db53cc85da13ad29"
)
  throw Error("Review catalog baseline");
const check = process.argv[2] === "--check";
if (process.argv.length !== (check ? 4 : 2))
  throw Error("Expected no arguments or --check NNN");
const files = readdirSync("db/migrations").filter((f) =>
  /^\d{3}_[a-z0-9_]+\.sql$/.test(f),
);
const n = check
  ? Number(process.argv[3])
  : Math.max(...files.map((f) => Number(f.slice(0, 3)))) + 1;
if (!Number.isInteger(n) || n < 135 || n > 999)
  throw Error("Review migration sequence");
const canonical = "db/migrations/" + n + "_reconcile_experiences.sql";
const assertions = "db/operations/" + n + "_assertions.sql";
const ledger = "db/operations/" + n + "_record_applied.sql";
if (
  !check &&
  [canonical, assertions, ledger, ledger.replace(".sql", ".json")].some(
    existsSync,
  )
)
  throw Error("Occupied output");
const pins = [];
for (let i = 130; i < n; i++) {
  const matches = files.filter((f) => f.startsWith(i + "_"));
  if (matches.length !== 1) throw Error("Ambiguous predecessor");
  const file = matches[0];
  pins.push(`('${file}','${hash(readFileSync("db/migrations/" + file))}')`);
}
const target =
  base.slice(0, base.indexOf("DO $target$")) +
  `LOCK TABLE dojo.schema_migration IN SHARE ROW EXCLUSIVE MODE;
DO $target$ BEGIN
 IF current_database()<>'tullyelly_db' OR current_user<>'tullyelly_admin' OR session_user<>current_user
 OR coalesce(current_setting('neon.branch_id',true),'') NOT IN ('br-crimson-fog-ae22ws22','br-withered-snow-aea0yck6')
 THEN RAISE EXCEPTION 'Wrong target or operator'; END IF;
 IF EXISTS(WITH expected(filename,checksum) AS (VALUES
${pins.join(",\n")}
 ), actual AS (SELECT * FROM dojo.schema_migration WHERE substring(filename from '^[0-9]+')::numeric>=130
 AND filename<>'${n}_reconcile_experiences.sql')
 SELECT FROM expected e FULL JOIN actual a USING(filename)
 WHERE a.filename IS NULL OR e.filename IS NULL OR a.checksum IS DISTINCT FROM e.checksum
 OR a.checksum_algorithm IS DISTINCT FROM 'sha256' OR a.status IS DISTINCT FROM 'applied'
 OR a.applied_at IS NULL OR a.error_message IS NOT NULL)
 THEN RAISE EXCEPTION 'Unexpected migration history'; END IF;
END $target$;
LOCK TABLE experiences_private.enrollment, experiences_private.operation IN SHARE ROW EXCLUSIVE MODE;
`;
// The copied catalog uses production OIDs and the corresponding protected dependency digest.
// Match only the exact inherited profile. Never relax the runtime catalog.
const catalog = base
  .slice(base.indexOf(" IF (WITH roles AS ("))
  .replace(
    /SELECT CASE current_setting\('neon.branch_id'\).*? END::regrole client/,
    "SELECT (SELECT login::regrole FROM experiences_private.enrollment) client",
  )
  .replace("rolcanlogin<>(rolname='experiences_runtime_dev')", "rolcanlogin")
  .replaceAll(
    "eeffb9718da047031267d2d8eb2a90a80026dd26d5d64283597a1098f889d8d2",
    "6b9f29db5b52cf4889604ae5b0843314316928f65f3a3549ea65fe6460db1f30",
  )
  .replace("END $pilot$;", "END $profile$;")
  .replaceAll("134 unexpected", "Unexpected");
const profile = (after) =>
  `DO $profile$
BEGIN
 PERFORM pg_stat_clear_snapshot();
 IF EXISTS(SELECT FROM pg_stat_activity WHERE usename IN ('experiences_runtime_dev','experiences_runtime_prod'))
 THEN RAISE EXCEPTION 'Drain Experiences sessions'; END IF;
 IF (SELECT count(*) FROM experiences_private.enrollment)<>1
 OR NOT EXISTS(SELECT FROM experiences_private.enrollment e JOIN pg_roles r ON r.rolname=e.login
 WHERE e.singleton AND NOT e.enabled AND e.issued_at IS NULL AND e.expires_at IS NULL
 AND NOT r.rolcanlogin AND r.rolvaliduntil IS NULL AND e.actor='3139edc3-2957-4804-aabc-814070eab5d2'
 AND ((e.branch_id='br-withered-snow-aea0yck6' AND e.login='experiences_runtime_prod'${after ? " AND e.branch_id=current_setting('neon.branch_id')" : ""})
 OR (e.branch_id='br-crimson-fog-ae22ws22' AND e.login='experiences_runtime_dev' AND e.branch_id=current_setting('neon.branch_id')))
 AND NOT EXISTS(SELECT FROM pg_shdepend WHERE refclassid='pg_authid'::regclass AND refobjid=r.oid
 AND dbid<>(SELECT oid FROM pg_database WHERE datname=current_database())))
 THEN RAISE EXCEPTION 'Expected disabled binding and isolated NOLOGIN role'; END IF;
 IF (SELECT array_agg(operation ORDER BY operation COLLATE "C") FROM experiences_private.operation)
 IS DISTINCT FROM ARRAY['card.lcs.save.v1','experience.postal.save.v1']
 OR EXISTS(SELECT FROM experiences_private.operation WHERE enabled OR approval IS NOT NULL OR approved_at IS NOT NULL)
 OR EXISTS(SELECT FROM xp_lcs_private.control WHERE enabled OR expires_at IS NOT NULL OR enrolled_at IS NOT NULL)
 THEN RAISE EXCEPTION 'Unexpected operation or standalone approval'; END IF;
 IF EXISTS(SELECT FROM experiences_private.audit) OR EXISTS(SELECT FROM dojo.xp_lcs_receipt)
 OR EXISTS(SELECT FROM dojo.xp_postal_receipt)
 OR EXISTS(SELECT FROM dojo.audit_log WHERE action='experiences.credential.bootstrap.v1')
 THEN RAISE EXCEPTION 'Preserve existing evidence and reconcile separately'; END IF;
` + catalog;
const change = `DO $rebind$
BEGIN
 IF current_setting('neon.branch_id')='br-crimson-fog-ae22ws22'
 AND EXISTS(SELECT FROM experiences_private.enrollment WHERE login='experiences_runtime_prod') THEN
  ALTER ROLE experiences_runtime_prod NOLOGIN PASSWORD NULL;
  ALTER ROLE experiences_runtime_prod RENAME TO experiences_runtime_dev;
  UPDATE experiences_private.enrollment SET branch_id='br-crimson-fog-ae22ws22',login='experiences_runtime_dev'
  WHERE singleton AND NOT enabled AND branch_id='br-withered-snow-aea0yck6' AND login='experiences_runtime_prod';
  IF NOT FOUND THEN RAISE EXCEPTION 'Binding changed'; END IF;
 END IF;
END $rebind$;
`;
const source =
  `-- WU-1662. James only. Rebind a disabled copy in development. No production role changes.
BEGIN;
` +
  target +
  `DO $unused$ BEGIN
 IF EXISTS(SELECT FROM dojo.schema_migration WHERE filename LIKE '${n}%') THEN RAISE EXCEPTION 'Slot occupied'; END IF;
END $unused$;
` +
  profile(false) +
  change +
  profile(true) +
  "COMMIT;\n";
for (const [path, data] of [
  [canonical, source],
  [assertions, target + profile(true)],
]) {
  if (check) {
    if (readFileSync(path, "utf8") !== data) throw Error("Drift: " + path);
  } else writeFileSync(path, data, { flag: "wx" });
}
if (!check) prepare(canonical, assertions, ledger);
prepare(canonical, assertions, ledger, { check: true });
console.log(canonical, ledger);
