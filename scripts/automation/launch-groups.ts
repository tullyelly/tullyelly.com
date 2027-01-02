import { checkLaunchSession } from "./launch-session";
import { z } from "zod";
import { writerGroupsV1 } from "./writer-groups";
import { shopCapture } from "./shop";
import { mealCapture } from "./meal";
import { antiqueCapture } from "./antique";
import { postalCapture } from "./postal";
import { playCapture } from "./play";
import { listenCapture } from "./listen";
import { tradeCapture } from "./trade";
import { setCapture } from "./set-progress";
import { linkCapture } from "./snapshot-link";
import type { ProtectedContext } from "./engine";
import { executeVerifiedWrite } from "./engine";
import { createHash } from "node:crypto";
import { isDeepStrictEqual } from "node:util";

// Fixed capability surface. The transport never supplies a schema, role or API name.
export const launchGroups = {
  experiences: writerGroupsV1.experiences,
  collections: writerGroupsV1.collections,
} as const;
export type LaunchGroup = keyof typeof launchGroups;
export type LaunchOperation = (typeof launchGroups)[LaunchGroup][number];
const operations = z.enum([
  ...launchGroups.experiences,
  ...launchGroups.collections,
]);
const routes = {
  "card.lcs.save.v1": [shopCapture.envelope, "experiences_api.lcs"],
  "experience.meal.save.v1": [mealCapture.envelope, "experiences_api.meal"],
  "experience.antique.save.v1": [
    antiqueCapture.envelope,
    "experiences_api.antique",
  ],
  "experience.postal.save.v1": [
    postalCapture.envelope,
    "experiences_api.postal",
  ],
  "experience.play.save.v1": [playCapture.envelope, "experiences_api.play"],
  "experience.listen.save.v1": [
    listenCapture.envelope,
    "experiences_api.listen",
  ],
  "card.trade.save.v1": [tradeCapture.envelope, "collections_api.trade"],
  "card.sets.save.v1": [setCapture.envelope, "collections_api.sets"],
  "card.link.save.v1": [linkCapture.envelope, "collections_api.link"],
} as const satisfies Record<LaunchOperation, readonly [z.ZodType, string]>;

export function parseLaunchRequest(group: LaunchGroup, value: unknown) {
  const { operation } = z.object({ operation: operations }).parse(value);
  if (!launchGroups[group]?.some((name) => name === operation))
    throw Error("WRONG_GROUP");
  const request = routes[operation][0].parse(value);
  if (Buffer.byteLength(JSON.stringify(request)) > 16384)
    throw Error("OVERSIZED");
  return { operation, request };
}

// A review may cover a subset. Omission never grants authority. Each included
// operation has its own revocable UUID. No role, target or SQL comes from input.
const decision = z.strictObject({
  group: z.enum(["experiences", "collections"]),
  environment: z.enum(["development", "production"]),
  expiresAt: z.iso.datetime(),
  approvals: z.partialRecord(operations, z.uuid()),
});
export function launchApproval(
  group: LaunchGroup,
  environment: "development" | "production",
  operation: LaunchOperation,
  raw: unknown,
  now = Date.now(),
) {
  const p = decision.parse(raw);
  const ids = Object.values(p.approvals);
  const remaining = Date.parse(p.expiresAt) - now;
  if (
    p.group !== group ||
    p.environment !== environment ||
    !(remaining > 0 && remaining <= 90 * 86400000) ||
    new Set(ids.map((id) => id.toLowerCase())).size !== ids.length ||
    Object.keys(p.approvals).some(
      (key) => !launchGroups[group].some((op) => op === key),
    )
  )
    throw Error("GROUP_POLICY_MISMATCH");
  const token = p.approvals[operation];
  if (!token) throw Error("OPERATION_DISABLED");
  const approved = Object.keys(p.approvals)
    .map((key) => routes[operations.parse(key)][1])
    .sort();
  return { token, expiresAt: p.expiresAt, approved };
}

export interface LaunchContext extends ProtectedContext {
  readonly group: LaunchGroup;
  // Read from the protected policy, never from the request.
  decision(): unknown;
}

// For the protected host only. Its inspect method must attest the installed
// artifacts, branch, login, grants and routine definitions before any API call.
export async function executeLaunchCapture(
  context: LaunchContext,
  raw: unknown,
) {
  const group = context.group;
  const development = context.development;
  if (typeof development !== "boolean") throw Error("WRONG_TARGET");
  const env = development ? "development" : "production";
  const { operation, request } = parseLaunchRequest(group, raw);
  const { requestId, input } = request;
  const name = routes[operation][1];
  const fingerprint = createHash("sha256")
    .update(JSON.stringify(request))
    .digest("hex");
  const payload = JSON.stringify(input);
  const snapshot = () =>
    launchApproval(group, env, operation, context.decision());
  const original = snapshot();
  function current() {
    if (!isDeepStrictEqual(original, snapshot()))
      throw Error("OPERATION_DISABLED");
  }
  const receipt = z.strictObject({
    ok: z.literal(true),
    requestId: z.literal(requestId),
    id: z.uuid(),
    fingerprint: z.literal(fingerprint),
    lot: z
      .string()
      .regex(/^[1-9]\d*$/)
      .nullable(),
    on: z.literal(input.on),
    outcome: z.literal("saved"),
  });
  const scoped: ProtectedContext = {
    development: context.development,
    open: () => context.open(),
    audit: (event) => context.audit(event),
    checkArtifact: () => context.checkArtifact(),
    async authorize(write) {
      current();
      await context.authorize(write);
    },
    async inspect(db) {
      await checkLaunchSession(
        db,
        group,
        development,
        original.approved,
        original.expiresAt,
      );
      if ((await context.inspect(db)).trusted !== true)
        throw Error("GROUP_POLICY_MISMATCH");
      current();
      const ready = await db.query(`SELECT ${name}_ready_v1() AS approval`);
      if (ready.rows.length !== 1 || ready.rows[0]?.approval !== original.token)
        throw Error("OPERATION_DISABLED");
      return { approval: original.token };
    },
  };
  await scoped.authorize(true);
  await scoped.checkArtifact();
  scoped.audit({ operation, requestId, outcome: "attempt" });
  return executeVerifiedWrite(scoped, {
    operation,
    requestId,
    async save(db) {
      const result = await db.query(
        `SELECT ${name}_save_v1($1::uuid,$2::jsonb,$3::text) AS result`,
        [requestId, payload, fingerprint],
      );
      if (result.rows.length !== 1) throw Error("RECONCILE");
      return receipt.parse(result.rows[0]?.result);
    },
    async commitCheck(db) {
      const result = await db.query(
        `SELECT ${name}_commit_v1($1::uuid,$2::text) AS allowed`,
        [requestId, fingerprint],
      );
      if (result.rows.length !== 1 || result.rows[0]?.allowed !== true)
        throw Error("GROUP_COMMIT_DENIED");
      current();
    },
    async read() {
      await scoped.authorize(false);
      await scoped.checkArtifact();
      const db = await scoped.open();
      try {
        await db.query("BEGIN READ ONLY");
        await scoped.inspect(db);
        const result = await db.query(
          `SELECT receipt,verified FROM ${name}_read_v1($1::uuid,$2::jsonb)`,
          [requestId, payload],
        );
        const row = result.rows[0];
        if (
          result.rows.length !== 1 ||
          !row ||
          !(
            (row.receipt === null && row.verified === false) ||
            (row.verified === true && receipt.safeParse(row.receipt).success)
          )
        )
          throw Error("RECONCILE");
        current();
        await db.query("COMMIT");
        return row;
      } finally {
        await db.end();
      }
    },
    verify(expected, observed) {
      if (
        observed.verified !== true ||
        !isDeepStrictEqual(expected, observed.receipt)
      )
        throw Error("READBACK_MISMATCH");
    },
    audit: (r) => ({ id: r.id }),
  });
}
