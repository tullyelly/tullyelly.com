/** Dedicated service entrypoint. Never select a target or identity from stdin. */
import { Client, type ClientConfig } from "pg";
import { z } from "zod";
import { createHash } from "node:crypto";
import { userInfo } from "node:os";
import {
  constants,
  openSync,
  closeSync,
  fstatSync,
  fsyncSync,
  writeSync,
  readFileSync,
  lstatSync,
  realpathSync,
} from "node:fs";
import { dirname } from "node:path";
import type { DatabaseSession } from "./engine";
import { configuration } from "./closed-host-proof";
import { launchCatalogSql } from "./launch-catalog";
import { requireGroupTls } from "./security";
import {
  executeLaunchCapture,
  launchGroups,
  type LaunchContext,
} from "./launch-groups";
import { checkLaunchSession } from "./launch-session";
import { readOperationInput } from "./cli-input";

const root = "/opt/tullyelly-automation/groups-v1";
const targets = z.enum([
  "collections-dev",
  "experiences-dev",
  "collections-prod",
  "experiences-prod",
]);
type Target = z.infer<typeof targets>;
const catalogs = {
  dev: "cd47c82754470a6386776567da18d0f4111c2cde8b980ecf4d5e33dfe3c3029f",
  prod: "7b4344bd81f91f18149c09970a82fcaf8ef3e121cefbc6287e821fec97e18247",
};
const actor = "3139edc3-2957-4804-aabc-814070eab5d2";
const sha = (v: Buffer) => createHash("sha256").update(v).digest("hex");
function check(ok: unknown): asserts ok {
  if (!ok) throw Error("UNTRUSTED");
}
const policySchema = z.strictObject({
  target: targets,
  runner: z.string().regex(/^[a-f0-9]{64}$/),
  caller: z.number().int().positive(),
  enabled: z.boolean(),
  actor: z.literal(actor),
  expiresAt: z.iso.datetime().nullable(),
  approvals: z.record(z.string(), z.uuid()),
});
export function policyFor(
  raw: unknown,
  target: Target,
  runner: string,
  caller: number,
  inspection: boolean,
  deadline: string,
) {
  const p = policySchema.parse(raw);
  check(p.target === target && p.runner === runner && p.caller === caller);
  const group = target.startsWith("collections-")
    ? "collections"
    : "experiences";
  const environment = target.endsWith("-dev") ? "development" : "production";
  if (inspection)
    check(
      !p.enabled &&
        p.expiresAt === null &&
        Object.keys(p.approvals).length === 0,
    );
  else
    check(
      p.enabled &&
        p.expiresAt &&
        Date.parse(p.expiresAt) > Date.now() &&
        Date.parse(p.expiresAt) <= Date.parse(deadline) &&
        Object.keys(p.approvals).length > 0,
    );
  return { group, environment, expiresAt: p.expiresAt, approvals: p.approvals };
}
function protectedFile(path: string, mode: number, gid: number) {
  check(realpathSync(path) === path);
  for (let parent = dirname(path); ; parent = dirname(parent)) {
    const st = lstatSync(parent);
    check(st.isDirectory() && st.uid === 0 && !(st.mode & 0o022));
    if (parent === "/") break;
  }
  const fd = openSync(
    path,
    constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK,
  );
  try {
    const st = fstatSync(fd);
    check(
      st.isFile() &&
        st.nlink === 1 &&
        st.uid === 0 &&
        st.gid === gid &&
        (st.mode & 0o7777) === mode &&
        st.size < 128 * 1024 * 1024,
    );
    return readFileSync(fd);
  } finally {
    closeSync(fd);
  }
}
export async function catalogProof(db: DatabaseSession, development: boolean) {
  const { rows } = await db.query(launchCatalogSql);
  check(
    rows.length === 1 &&
      rows[0]?.native ===
        "793a79a611960fa551d8656758b301abc72585a663c1b19162a33fe9a4a6b319" &&
      rows[0]?.catalog === catalogs[development ? "dev" : "prod"],
  );
  return { trusted: true };
}
async function main() {
  const { username, uid, gid } = userInfo();
  const target = targets.parse(username.slice("tullyelly-".length));
  check(
    username === "tullyelly-" + target &&
      uid > 0 &&
      gid > 0 &&
      process.argv[1] === root + "/runner.cjs" &&
      process.execPath === root + "/node",
  );
  check(
    process.argv.length === 3 &&
      ["--inspect", "--save"].includes(process.argv[2]),
  );
  const inspection = process.argv[2] === "--inspect";
  const caller = Number(process.env.SUDO_UID);
  const development = target.endsWith("-dev");
  const group = target.startsWith("collections-")
    ? "collections"
    : "experiences";
  const dir = "/etc/" + username;
  const local = (path: string) =>
    JSON.parse(protectedFile(path, 0o640, gid).toString("utf8"));
  const credentials = () =>
    configuration(
      target,
      local(dir + "/policy.json"),
      local(dir + "/secret.json"),
    );
  const { config, expires } = credentials();
  const runner = sha(protectedFile(root + "/runner.cjs", 0o444, 0));
  const decision = () =>
    policyFor(
      local(root + "/" + target + "/policy.json"),
      target,
      runner,
      caller,
      inspection,
      expires,
    );
  const artifact = async () => {
    check(
      sha(protectedFile(root + "/runner.cjs", 0o444, 0)) === runner &&
        sha(protectedFile(root + "/node", 0o555, 0)) ===
          "fd04c01498102c8c11a57e727e16c3fa389d522af541ec98604d0b3fc8cd75da",
    );
    check(credentials().config.password === config.password);
    decision();
  };
  await artifact();
  const open = async () => {
    const options: ClientConfig & { enableChannelBinding: true } = {
      ...config,
      ssl: {
        rejectUnauthorized: true,
        servername: config.host,
        minVersion: "TLSv1.2",
      },
      enableChannelBinding: true,
      application_name: "tullyelly:groups:v1",
      connectionTimeoutMillis: 10000,
      statement_timeout: 30000,
      query_timeout: 35000,
    };
    const db = new Client(options);
    db.on("error", () => {
      process.exitCode = 1;
    });
    try {
      await db.connect();
      requireGroupTls(db.connection.stream);
      return db as unknown as DatabaseSession;
    } catch (error) {
      await db.end().catch(() => undefined);
      throw error;
    }
  };
  if (inspection) {
    const db = await open();
    try {
      await db.query("BEGIN READ ONLY");
      const apis = launchGroups[group].map(
        (op) => group + "_api." + op.split(".")[1],
      );
      await checkLaunchSession(db, group, development, apis, expires);
      await catalogProof(db, development);
      await db.query("ROLLBACK");
      await artifact();
    } finally {
      await db.end();
    }
    console.log("DISABLED_PROFILE_OK");
    return;
  }
  const input = await readOperationInput("save", 16384);
  const fd = openSync(
    root + "/" + target + "/audit.jsonl",
    constants.O_APPEND |
      constants.O_WRONLY |
      constants.O_NOFOLLOW |
      constants.O_NONBLOCK,
  );
  try {
    const st = fstatSync(fd);
    check(
      st.isFile() &&
        st.uid === uid &&
        st.gid === gid &&
        st.nlink === 1 &&
        (st.mode & 0o7777) === 0o600,
    );
    const ctx: LaunchContext = {
      group,
      development,
      decision,
      open,
      checkArtifact: artifact,
      async authorize() {
        decision();
      },
      inspect: (db) => catalogProof(db, development),
      audit(event) {
        const line = Buffer.from(
          JSON.stringify({
            ...event,
            actor,
            target,
            at: new Date().toISOString(),
          }) + "\n",
        );
        check(writeSync(fd, line) === line.length);
        fsyncSync(fd);
      },
    };
    const result = await executeLaunchCapture(ctx, input);
    console.log(JSON.stringify(result));
  } finally {
    closeSync(fd);
  }
}
if (typeof require !== "undefined" && require.main === module)
  main().catch(() => {
    console.error("Group operation stopped. Reconcile before retry.");
    process.exitCode = 1;
  });
