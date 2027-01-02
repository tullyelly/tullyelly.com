/** Print one fixed SELECT for the read-only Neon connector. No connection or credentials. */
import { writerGroupsV1 as groups } from "./writer-groups";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";

import { lstatSync, realpathSync } from "node:fs";
// Only public installed artifacts. Never open a private directory, policy or secret.
function installed(
  domain: "bricks" | "cardattack" | "experiences-dev",
  expected?: string,
) {
  const root = "/opt/tullyelly-automation/" + domain;
  try {
    const checked = (file: string) => {
      const stat = lstatSync(file);
      if (
        realpathSync(file) !== file ||
        stat.uid !== 0 ||
        stat.mode & 0o022 ||
        !stat.isFile()
      )
        throw Error("Untrusted file");
      return readFileSync(file);
    };
    const digest = (bytes: Buffer) =>
      createHash("sha256").update(bytes).digest("hex");
    const manifest = checked(root + "/manifest.json");
    if (!expected) return "present, owner verification pending";
    if (digest(manifest) !== expected) return "manifest mismatch";
    const m = JSON.parse(manifest.toString());
    for (const [file, key] of Object.entries({
      node: "nodeSha",
      "runner.cjs": "runnerSha",
      "launcher.sh": "launcherSha",
      "package-lock.json": "lockSha",
      "guard.py": "guardSha",
    })) {
      if (digest(checked(root + "/" + file)) !== m[key])
        return "artifact mismatch";
    }
    if (
      digest(checked("/usr/local/sbin/tullyelly-" + domain)) !== m.launcherSha
    )
      return "launcher mismatch";
    return "public files match, private proof separate";
  } catch {
    return "absent or unverified";
  }
}
const bricks = installed(
  "bricks",
  "e4087ecada909449666d5520ae6bb47c4ea7454fac1b92d4601cf6f5ad258b1c",
);
const membership = installed(
  "cardattack",
  "e94eb9f5605f2bc4d75ef5c3f8c2c6fd1fc7e90db5726cc922d67c0a6518e7b4",
);
const candidate = installed("experiences-dev");

const legacy = (
  schema: "automation" | "cardattack",
  name: string,
  operation: string,
) => `
 SELECT '${name}', '${operation}', c.branch_id, a.login::text, c.read_enabled AND c.write_enabled AND a.can_read AND a.can_write AND a.enabled,
 least(a.expires_at,r.rolvaliduntil),r.rolcanlogin AND r.rolvaliduntil IS NOT NULL AND a.expires_at IS NOT NULL AND a.login='${schema === "automation" ? "bricks" : "cardattack"}_runtime_prod'
 FROM (SELECT 1) seed LEFT JOIN ${schema}_private.control c ON c.singleton LEFT JOIN ${schema}_private.client a ON true LEFT JOIN pg_roles r ON r.rolname=a.login`;
const switches = process.argv.slice(2);
if (
  switches.some(
    (k) =>
      ![
        "--before",
        "--renewals",
        "--staged",
        "--login",
        "--access",
        "--public",
        "--links",
        "--readers",
        "--trades",
        "--delta",
      ].includes(k),
  )
)
  throw Error("Unsupported switch");
const before = switches.includes("--before");
const staged = switches.includes("--staged");
const login = switches.includes("--login");
const delta = switches.includes("--delta");
const trades = delta || switches.includes("--trades");
const readers = trades || switches.includes("--readers");
const links = readers || switches.includes("--links");
const published = links || switches.includes("--public");
const access = published || switches.includes("--access");
if (
  [
    before,
    staged,
    login,
    switches.includes("--access"),
    switches.includes("--public"),
    switches.includes("--links"),
    switches.includes("--readers"),
    switches.includes("--trades"),
    delta,
  ].filter(Boolean).length > 1
)
  throw Error("Conflicting enrollment profiles");
// The old two-operation catalog is fixed to the retired pilot. Check the
// complete disabled deployment, including prior owners and the selected ledger.
const verification = before
  ? ""
  : execFileSync(
      "/usr/bin/python3",
      [
        "-I",
        "-B",
        delta
          ? "scripts/experience-set-150.py"
          : trades
            ? "scripts/experience-trade-readers-149.py"
            : readers
              ? "scripts/experience-readers-148.py"
              : links
                ? "scripts/experience-links-147.py"
                : published
                  ? "scripts/experience-public-146.py"
                  : access
                    ? "scripts/group-access-145.py"
                    : login
                      ? "scripts/group-login-144.py"
                      : staged
                        ? "scripts/group-enrollment-143.py"
                        : "scripts/group-branch-binding-142.py",
        "--after",
      ],
      { encoding: "utf8" },
    )
      .trim()
      .replace(/;$/, "")
      .replace(/^\s*--.*$/gm, "");
function group(
  name: "Experiences" | "Collections",
  schema: "experiences" | "collections",
) {
  const values = groups[schema].map((op) => "('" + op + "')").join(",");
  if (before)
    return `SELECT '${name}',p.op,NULL,NULL,false,NULL::timestamptz,
 to_regnamespace('${schema}_private') IS NULL AND NOT EXISTS(SELECT FROM dojo.schema_migration WHERE filename LIKE '${schema === "experiences" ? "130" : "140"}%')
 FROM (VALUES ${values}) p(op)`;
  return `SELECT '${name}',p.op,e.branch_id,e.login::text,e.enabled AND a.enabled,e.expires_at,
 ${
   access || login || staged
     ? "v.closed_ok AND v.preserved_ok AND v.packet_ok AND v.recorded_ok" +
       (login || access
         ? " AND v.slot_ok AND v.isolation_ok AND v.tables_ok AND v.methods_ok"
         : "") +
       (access ? " AND v.access_ledger_ok AND v.access_ok" : "") +
       (published
         ? " AND v.publication_ledger_ok AND v.defaults_ok AND v.parity_ok AND v.imported_ok" +
           (links
             ? " AND v.links_ledger_ok AND v.links_ok AND v.activity_ok" +
               (readers
                 ? " AND v.readers_ledger_ok AND v.views_ok AND v.defaults_acl_ok AND v.activity_parity_ok AND v.visits_parity_ok AND v.ratings_parity_ok" +
                   (trades
                     ? " AND v.trade_ledger_ok AND v.trade_views_ok AND v.trade_acl_ok AND v.trade_parity_ok AND v.trade_day_parity_ok AND v.trade_card_traffic_trade_parity_ok AND v.trade_card_traffic_day_parity_ok AND v.trade_hall_of_fame_induction_parity_ok AND v.trade_hall_of_famer_parity_ok AND v.trade_partner_summary_parity_ok" +
                       (delta ? " AND v.delta_ok" : "")
                     : "")
                 : "")
             : "")
         : "")
     : `v.history_ok AND v.ledger_ok AND v.dependencies_ok AND v.binding_ok AND v.enrollment_ok
 AND v.membership_ok AND v.pilot_ok AND v.scope_ok AND v.guards_ok`
 }
 AND r.oid IS NOT NULL AND r.rolvaliduntil IS NOT DISTINCT FROM e.expires_at AND a.operation IS NOT NULL
 AND e.actor='3139edc3-2957-4804-aabc-814070eab5d2'
 AND e.login=CASE e.branch_id WHEN 'br-crimson-fog-ae22ws22' THEN '${schema}_runtime_dev'
 WHEN 'br-withered-snow-aea0yck6' THEN '${schema}_runtime_prod' END
 AND ((e.issued_at IS NULL AND e.expires_at IS NULL AND NOT r.rolcanlogin AND NOT e.enabled)
 OR (e.issued_at<=statement_timestamp() AND e.expires_at>statement_timestamp() AND r.rolcanlogin))
 FROM (VALUES ${values}) p(op) CROSS JOIN verified v
 LEFT JOIN ${schema}_private.enrollment e ON e.singleton
 LEFT JOIN ${schema}_private.operation a ON a.operation=p.op LEFT JOIN pg_roles r ON r.rolname=e.login`;
}
console.log(`WITH target AS (
 SELECT current_setting('neon.branch_id',true) branch,current_database() db,statement_timestamp() checked
)${before ? "" : ", verified AS MATERIALIZED (" + verification + ")"}, inventory(team,operation,bound,account,enabled,expiry,valid) AS (
${legacy("automation", "Legacy Bricks", "bricks.save.v1")}
 UNION ALL ${legacy("cardattack", "Relationships", groups.relationships[0])}
 UNION ALL ${group("Experiences", "experiences")}
 UNION ALL ${group("Collections", "collections")}
), report AS (
 SELECT branch,db,checked,CASE branch WHEN 'br-crimson-fog-ae22ws22' THEN 'development' WHEN 'br-withered-snow-aea0yck6' THEN 'production' ELSE 'unknown' END environment,
 team,operation,bound,account,expiry,
 (SELECT count(*) FROM pg_stat_activity WHERE usename=account OR (team='Experiences' AND account IS NOT NULL AND usename IN ('experiences_runtime_dev','experiences_runtime_prod'))) AS sessions,
 CASE WHEN branch='br-withered-snow-aea0yck6' AND team='Legacy Bricks' THEN '${bricks}'
 WHEN branch='br-withered-snow-aea0yck6' AND team='Relationships' THEN '${membership}'
 WHEN branch='br-crimson-fog-ae22ws22' AND team='Experiences' THEN 'retired pilot: ${candidate}'
 WHEN team IN ('Experiences','Collections') THEN 'group host pending'
 ELSE 'no local deployment expected' END AS local_host,
 ${before ? "NULL::text" : `(SELECT to_char(approved_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') FROM experiences_private.operation o WHERE o.operation=inventory.operation AND o.enabled UNION ALL SELECT to_char(approved_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') FROM collections_private.operation o WHERE o.operation=inventory.operation AND o.enabled)`} AS approved_at,CASE
 WHEN db<>'tullyelly_db' OR coalesce(branch,'') NOT IN ('br-crimson-fog-ae22ws22','br-withered-snow-aea0yck6') THEN 'stop: wrong target'
 WHEN team IN ('Experiences','Collections') AND branch IS DISTINCT FROM bound AND EXISTS(
 SELECT FROM pg_stat_activity WHERE usename IN ('experiences_runtime_dev','experiences_runtime_prod','collections_runtime_dev','collections_runtime_prod')) THEN 'stop: drain sessions before reconciliation'
 WHEN branch='br-crimson-fog-ae22ws22' AND bound='br-withered-snow-aea0yck6' AND team='Experiences' THEN 'stop: copied Experiences binding'
 WHEN branch='br-crimson-fog-ae22ws22' AND bound='br-withered-snow-aea0yck6' AND team='Collections' THEN 'stop: copied Collections binding'
 WHEN count(*) OVER(PARTITION BY team,operation)<>1 OR valid IS DISTINCT FROM true THEN 'stop: reconcile catalog or ledger'
 WHEN account IS NULL THEN 'pending setup'
 WHEN branch IS DISTINCT FROM bound AND (branch<>'br-crimson-fog-ae22ws22' OR bound IS DISTINCT FROM 'br-withered-snow-aea0yck6') THEN 'stop: unexpected binding'
 WHEN branch IS DISTINCT FROM bound THEN 'copied controls, excluded'
 WHEN team IN ('Experiences','Collections') AND expiry IS NULL THEN 'disabled, private enrollment pending'
 WHEN NOT enabled THEN 'disabled'
 WHEN team='Legacy Bricks' AND '${bricks}' NOT LIKE 'public files match%' OR team='Relationships' AND '${membership}' NOT LIKE 'public files match%' THEN 'stop: verify installed artifacts'
 WHEN expiry IS NULL OR NOT isfinite(expiry) OR expiry<=checked THEN 'stop: expired or invalid'
 WHEN expiry<=checked+interval '720 hours' THEN 'renew'
 ELSE 'DB enabled, host proof required' END AS health
 FROM target CROSS JOIN inventory
) ${switches.includes("--renewals") ? `SELECT branch,db,environment,checked,coalesce(jsonb_agg(DISTINCT jsonb_build_object('group',team,'expiry',expiry,'action',health)) FILTER(WHERE health='renew' OR health LIKE 'stop:%'),'"No action needed"'::jsonb) AS renewals FROM report GROUP BY branch,db,environment,checked` : "SELECT * FROM report ORDER BY team,operation"}`);
