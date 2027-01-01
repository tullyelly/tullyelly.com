/** Owner-only proof. The OS identity selects the profile, never user input. */
import { Client, type ClientConfig } from "pg";
import { createHash } from "node:crypto";
import { lstatSync, readFileSync, realpathSync } from "node:fs";
import { userInfo } from "node:os";
import { z } from "zod";
import { requireGroupTls } from "./security";
import { nativePolicySql } from "./catalog";

const dev = "br-crimson-fog-ae22ws22";
const prod = "br-withered-snow-aea0yck6";
const directDev =
  "8f7bbdd1c111a7eecbec11782d8f923ba14863acdc002ecf12f91a211d86c3e0";
const directProd =
  "b98c6f6d7ac9aec686addd521b8005a0ce4db197fe35dfd68e74a7a60701cdaf";
const profiles = {
  "collections-dev": [dev, "2027-04-01T07:47:08Z", [directDev]],
  "experiences-dev": [
    dev,
    "2027-03-31T06:00:19.647403Z",
    [
      directDev,
      "48084e3f9be83a7229c2cbccd6d0b54608cce7fec7db83f6f0ee009fcea398bc",
    ],
  ],
  "collections-prod": [prod, "2027-04-01T07:48:55Z", [directProd]],
  "experiences-prod": [prod, "2027-04-01T07:48:55Z", [directProd]],
} as const;
type Target = keyof typeof profiles;
function check(ok: unknown): asserts ok {
  if (!ok) throw Error("STOP");
}

export function configuration(
  target: Target,
  policy: unknown,
  secret: unknown,
) {
  const [branch, expires, pins] = profiles[target];
  if (target === "experiences-dev") {
    z.object({
      manifestSha: z.literal(
        "75684ac23bd0fbdcfa6913526f1b7af97bbf7d8b0f9d65f9108664f1fdd74f77",
      ),
      environment: z.literal("development"),
      actorId: z.literal("3139edc3-2957-4804-aabc-814070eab5d2"),
      writeEnabled: z.literal(false),
      readEnabled: z.literal(false),
      developmentProofEnabled: z.literal(false),
      approvals: z.object({}).strict(),
    }).parse(policy);
  } else
    z.object({
      domain: z.literal(target),
      enabled: z.literal(false),
      operations: z.tuple([]),
    })
      .strict()
      .parse(policy);
  const config = z
    .object({
      user: z.literal(target.replace("-", "_runtime_")),
      database: z.literal("tullyelly_db"),
      port: z.literal(5432),
      password: z.string().regex(/^[a-f0-9]{64}$/),
      host: z.string().endsWith(".neon.tech"),
    })
    .strict()
    .parse(secret);
  const digest = createHash("sha256").update(config.host).digest("hex");
  check(pins.some((pin) => pin === digest));
  return { branch, expires, config };
}

export const proofSql = `SELECT current_database()='tullyelly_db'
 AND current_setting('neon.branch_id',true)=$1 AND current_user=session_user AND session_user=$2::name
 AND current_setting('transaction_read_only')='on'
 AND EXISTS(SELECT FROM pg_roles r WHERE r.rolname=session_user AND r.rolcanlogin
 AND r.rolvaliduntil=$3::timestamptz AND r.rolvaliduntil>clock_timestamp()
 AND NOT (r.rolsuper OR r.rolinherit OR r.rolcreatedb OR r.rolcreaterole OR r.rolreplication OR r.rolbypassrls)
 AND r.rolconnlimit=2 AND r.rolconfig IS NULL AND NOT EXISTS(SELECT FROM pg_auth_members WHERE member=r.oid))
 AND NOT EXISTS(SELECT FROM pg_namespace n WHERE n.nspname NOT IN ('pg_catalog','information_schema','public')
 AND n.nspname !~ '^pg_(temp|toast)' AND has_schema_privilege(n.oid,'USAGE,CREATE'))
 AND NOT EXISTS(SELECT FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
 WHERE n.nspname IN ('collections_api','experiences_api') AND has_function_privilege(p.oid,'EXECUTE'))
 AND NOT EXISTS(SELECT FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
 WHERE n.nspname NOT IN ('pg_catalog','information_schema') AND n.nspname !~ '^pg_(temp|toast)'
 AND CASE WHEN c.relkind='S' THEN has_sequence_privilege(c.oid,'USAGE,SELECT,UPDATE')
 WHEN c.relkind IN ('r','p','v','m','f') THEN has_table_privilege(c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
 OR has_any_column_privilege(c.oid,'SELECT,INSERT,UPDATE,REFERENCES') ELSE false END)
 AND (${nativePolicySql})='793a79a611960fa551d8656758b301abc72585a663c1b19162a33fe9a4a6b319' AS trusted`;

let stage = "host isolation";
async function main() {
  const { username, uid, gid } = userInfo();
  const target = username.slice("tullyelly-".length) as Target;
  check(
    uid > 0 &&
      gid > 0 &&
      username === "tullyelly-" + target &&
      Object.hasOwn(profiles, target),
  );
  const dir = "/etc/" + username;
  const parent = lstatSync(dir);
  check(
    realpathSync(dir) === dir &&
      parent.isDirectory() &&
      parent.uid === 0 &&
      parent.gid === gid &&
      (parent.mode & 0o7777) === 0o750,
  );
  function file(name: string): unknown {
    const path = dir + "/" + name + ".json",
      s = lstatSync(path);
    check(
      realpathSync(path) === path &&
        s.isFile() &&
        s.nlink === 1 &&
        s.uid === 0 &&
        s.gid === gid &&
        (s.mode & 0o7777) === 0o640 &&
        s.size <= 4096,
    );
    return JSON.parse(readFileSync(path, "utf8"));
  }
  stage = "disabled policy and credential binding";
  const { config, branch, expires } = configuration(
    target,
    file("policy"),
    file("secret"),
  );
  const db = new Client({
    ...config,
    ssl: {
      rejectUnauthorized: true,
      servername: config.host,
      minVersion: "TLSv1.2",
    },
    enableChannelBinding: true,
    application_name: "tullyelly:login-proof:144",
    connectionTimeoutMillis: 10000,
    statement_timeout: 30000,
    query_timeout: 35000,
  } as ClientConfig & { enableChannelBinding: true });
  db.on("error", () => {
    process.exitCode = 1;
  });
  try {
    stage = "TLS and authentication";
    await db.connect();
    requireGroupTls(db.connection.stream);
    stage = "branch, expiry and permissions";
    await db.query("BEGIN READ ONLY");
    await db.query("SET LOCAL search_path=pg_catalog,pg_temp");
    const result = await db.query(proofSql, [branch, config.user, expires]);
    check(result.rows.length === 1 && result.rows[0].trusted === true);
    await db.query("ROLLBACK");
  } finally {
    await db.end();
  }
}
if (typeof require !== "undefined" && require.main === module)
  main()
    .then(() => console.log("LOGIN144_OK"))
    .catch(() => {
      console.error("Stop during " + stage + ". Leave writers disabled.");
      process.exitCode = 1;
    });
