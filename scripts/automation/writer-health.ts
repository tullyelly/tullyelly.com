/** Print one fixed SELECT for the read-only Neon connector. No connection or credentials. */
import { writerGroupsV1 as groups } from "./writer-groups";
import { experiencesCatalog } from "./experiences-catalog";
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

const checksum = createHash("sha256")
  .update(readFileSync("db/migrations/132_experiences_session_guard.sql"))
  .digest("hex");
const legacy = (
  schema: "automation" | "cardattack",
  name: string,
  operation: string,
) => `
 SELECT '${name}', '${operation}', c.branch_id, a.login::text, c.read_enabled AND c.write_enabled AND a.can_read AND a.can_write AND a.enabled,
 least(a.expires_at,r.rolvaliduntil),r.rolcanlogin AND r.rolvaliduntil IS NOT NULL AND a.expires_at IS NOT NULL AND a.login='${schema === "automation" ? "bricks" : "cardattack"}_runtime_prod'
 FROM (SELECT 1) seed LEFT JOIN ${schema}_private.control c ON c.singleton LEFT JOIN ${schema}_private.client a ON true LEFT JOIN pg_roles r ON r.rolname=a.login`;
const switches = process.argv.slice(2);
if (switches.some((k) => !["--before", "--renewals"].includes(k)))
  throw Error("Unsupported switch");
const before = switches.includes("--before");
// Only health inspection may follow the stored binding. The runtime still
// derives its required login from the actual branch and rejects copied state.
const observedCatalog = experiencesCatalog
  .replace(
    /SELECT CASE current_setting\('neon.branch_id'\).*? END::regrole client/,
    "SELECT (SELECT oid FROM pg_roles WHERE rolname=(SELECT login FROM experiences_private.enrollment WHERE singleton)) client",
  )
  .replace(
    "rolcanlogin<>(rolname='experiences_runtime_dev')",
    "rolcanlogin<>(SELECT issued_at IS NOT NULL FROM experiences_private.enrollment WHERE singleton)",
  );
const exp = before
  ? `SELECT 'Experiences',unnest(ARRAY['card.lcs.save.v1','experience.postal.save.v1']),NULL,NULL,false,NULL::timestamptz,
 to_regnamespace('experiences_private') IS NULL AND NOT EXISTS(SELECT FROM dojo.schema_migration WHERE filename LIKE '130%')`
  : `
 SELECT 'Experiences',p.op,e.branch_id,e.login::text,e.enabled AND a.enabled,e.expires_at,
 (SELECT verified FROM (${observedCatalog}) catalog)
 AND EXISTS(SELECT FROM dojo.schema_migration WHERE filename='132_experiences_session_guard.sql' AND checksum='${checksum}' AND status='applied' AND error_message IS NULL)
 AND e.login=CASE WHEN e.branch_id='br-crimson-fog-ae22ws22' THEN 'experiences_runtime_dev' ELSE 'experiences_runtime_prod' END
 AND r.oid IS NOT NULL AND r.rolvaliduntil IS NOT DISTINCT FROM e.expires_at AND a.operation IS NOT NULL
 AND e.actor='3139edc3-2957-4804-aabc-814070eab5d2'
 AND e.branch_id IN ('br-crimson-fog-ae22ws22','br-withered-snow-aea0yck6')
 AND ((e.issued_at IS NULL AND e.expires_at IS NULL AND NOT r.rolcanlogin AND NOT e.enabled
 AND NOT EXISTS(SELECT FROM experiences_private.operation WHERE enabled OR approval IS NOT NULL OR approved_at IS NOT NULL))
 OR (e.branch_id='br-crimson-fog-ae22ws22' AND e.issued_at<=statement_timestamp() AND e.expires_at>statement_timestamp() AND r.rolcanlogin))
 AND (SELECT count(*) FROM experiences_private.operation)=2
 FROM (VALUES ('card.lcs.save.v1'),('experience.postal.save.v1')) p(op)
 LEFT JOIN experiences_private.enrollment e ON e.singleton LEFT JOIN experiences_private.operation a ON a.operation=p.op LEFT JOIN pg_roles r ON r.rolname=e.login`;
const pending = [
  ...groups.collections.map((op) => ["Collections", op]),
  ...groups.experiences
    .filter(
      (op) => !["card.lcs.save.v1", "experience.postal.save.v1"].includes(op),
    )
    .map((op) => ["Experiences", op]),
];
console.log(`WITH target AS (
 SELECT current_setting('neon.branch_id',true) branch,current_database() db,statement_timestamp() checked
), inventory(team,operation,bound,account,enabled,expiry,valid) AS (
${legacy("automation", "Legacy Bricks", "bricks.save.v1")}
 UNION ALL ${legacy("cardattack", "Relationships", groups.relationships[0])}
 UNION ALL ${exp}
 UNION ALL SELECT team,operation,NULL,NULL,false,NULL::timestamptz,true FROM (VALUES ${pending.map(([name, op]) => "('" + name + "','" + op + "')").join(",")}) backlog(team,operation)
), report AS (
 SELECT branch,db,checked,CASE branch WHEN 'br-crimson-fog-ae22ws22' THEN 'development' WHEN 'br-withered-snow-aea0yck6' THEN 'production' ELSE 'unknown' END environment,
 team,operation,bound,account,expiry,
 (SELECT count(*) FROM pg_stat_activity WHERE usename=account OR (team='Experiences' AND account IS NOT NULL AND usename IN ('experiences_runtime_dev','experiences_runtime_prod'))) AS sessions,
 CASE WHEN branch='br-withered-snow-aea0yck6' AND team='Legacy Bricks' THEN '${bricks}'
 WHEN branch='br-withered-snow-aea0yck6' AND team='Relationships' THEN '${membership}'
 WHEN branch='br-crimson-fog-ae22ws22' AND operation IN ('card.lcs.save.v1','experience.postal.save.v1') THEN '${candidate}'
 ELSE 'no local deployment expected' END AS local_host,
 ${before ? "NULL::text" : `(SELECT to_char(approved_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') FROM experiences_private.operation o WHERE o.operation=inventory.operation AND o.enabled)`} AS approved_at,CASE
 WHEN db<>'tullyelly_db' OR coalesce(branch,'') NOT IN ('br-crimson-fog-ae22ws22','br-withered-snow-aea0yck6') THEN 'stop: wrong target'
 WHEN count(*) OVER(PARTITION BY team,operation)<>1 OR valid IS DISTINCT FROM true THEN 'stop: reconcile catalog or ledger'
 WHEN account IS NULL THEN 'pending setup'
 WHEN branch IS DISTINCT FROM bound AND (branch<>'br-crimson-fog-ae22ws22' OR bound IS DISTINCT FROM 'br-withered-snow-aea0yck6') THEN 'stop: unexpected binding'
 WHEN branch IS DISTINCT FROM bound AND team='Experiences' AND EXISTS(SELECT FROM pg_stat_activity WHERE usename IN ('experiences_runtime_dev','experiences_runtime_prod')) THEN 'stop: drain sessions before reconciliation'
 WHEN branch IS DISTINCT FROM bound AND team='Experiences' THEN 'stop: copied Experiences binding, reconcile disabled development before rehearsal'
 WHEN branch IS DISTINCT FROM bound THEN 'copied controls, excluded'
 WHEN team='Experiences' AND expiry IS NULL AND branch='br-crimson-fog-ae22ws22' THEN 'disabled, private enrollment pending'
 WHEN NOT enabled THEN 'disabled'
 WHEN team='Legacy Bricks' AND '${bricks}' NOT LIKE 'public files match%' OR team='Relationships' AND '${membership}' NOT LIKE 'public files match%' THEN 'stop: verify installed artifacts'
 WHEN expiry IS NULL OR NOT isfinite(expiry) OR expiry<=checked THEN 'stop: expired or invalid'
 WHEN expiry<=checked+interval '720 hours' THEN 'renew'
 ELSE 'DB enabled, host proof required' END AS health
 FROM target CROSS JOIN inventory
) ${switches.includes("--renewals") ? `SELECT branch,db,environment,checked,coalesce(jsonb_agg(DISTINCT jsonb_build_object('group',team,'expiry',expiry,'action',health)) FILTER(WHERE health='renew' OR health LIKE 'stop:%'),'"No action needed"'::jsonb) AS renewals FROM report GROUP BY branch,db,environment,checked` : "SELECT * FROM report ORDER BY team,operation"}`);
