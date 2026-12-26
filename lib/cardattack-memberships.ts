import { z } from "zod";
import { canonicalJson, BricksLogError } from "./bricks-logging";
import { createHash } from "node:crypto";

const text = z
  .string()
  .min(1)
  .max(2000)
  .refine((v) => v.trim().length > 0 && !/[\u0000-\u001f\u007f]/.test(v));
const slug = text.max(150);
const id = z.number().int().positive().max(Number.MAX_SAFE_INTEGER);
const reviewedOn = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const d = new Date(`${value}T00:00:00Z`);
    return (
      Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === value
    );
  });
const common = {
  homieId: id,
  name: text,
  slug,
  clanId: id,
  clanName: text,
  clanSlug: slug,
  sourceTagId: id.max(2147483647),
  targetTagId: id.max(2147483647),
  reviewedOn,
  evidenceUrl: z
    .string()
    .url()
    .max(2000)
    .refine((value) => {
      const u = new URL(value);
      return u.protocol === "https:" && !u.username && !u.password;
    }),
  participation: text,
  evidenceLocation: text.optional(),
};
export const membershipSchema = z.discriminatedUnion("basis", [
  z
    .object({
      ...common,
      basis: z.literal("played_for"),
      scope: z.enum(["college", "professional"]),
    })
    .strict(),
  z
    .object({
      ...common,
      basis: z.literal("fictional_team_member"),
      scope: z.literal("comics"),
      continuity: text,
      characterIdentity: text,
    })
    .strict(),
]);
export const membershipBatchSchema = z
  .object({ memberships: z.array(membershipSchema).min(1).max(20) })
  .strict()
  .superRefine((value, ctx) => {
    const keys = value.memberships.map(
      (m) => `${m.sourceTagId}:${m.targetTagId}`,
    );
    if (new Set(keys).size !== keys.length)
      ctx.addIssue({ code: "custom", message: "Duplicate membership pair" });
  });
export type MembershipBatch = z.infer<typeof membershipBatchSchema>;
export const cardattackEnvelopeSchema = z.discriminatedUnion("operation", [
  z
    .object({
      version: z.literal(1),
      operation: z.literal("cardattack.memberships.add.v1"),
      requestId: z.string().uuid(),
      input: membershipBatchSchema,
    })
    .strict(),
  z
    .object({
      version: z.literal(1),
      operation: z.literal("cardattack.memberships.read.v1"),
      input: z.object({ requestId: z.string().uuid().optional() }).strict(),
    })
    .strict(),
  z
    .object({ version: z.literal(1), operation: z.literal("health.v1") })
    .strict(),
  z
    .object({
      version: z.literal(1),
      operation: z.literal("development.verify.v1"),
    })
    .strict(),
]);
export type CardattackEnvelope = z.infer<typeof cardattackEnvelopeSchema>;
export function membershipRequestId(input: MembershipBatch) {
  const hex = createHash("sha256")
    .update("tullyelly:cardattack.memberships.add.v1\0")
    .update(canonicalJson(input))
    .digest("hex")
    .slice(0, 32)
    .split("");
  hex[12] = "8";
  hex[16] = ((parseInt(hex[16], 16) & 3) | 8).toString(16);
  const s = hex.join("");
  return `${s.slice(0, 8)}-${s.slice(8, 12)}-${s.slice(12, 16)}-${s.slice(16, 20)}-${s.slice(20)}`;
}
export function verifyMemberships(
  receipt: Record<string, unknown>,
  observed: Record<string, unknown>,
) {
  if (
    !Array.isArray(receipt.pairs) ||
    !Array.isArray(observed.pairs) ||
    receipt.pairs.length !== observed.pairs.length
  )
    throw new BricksLogError("SAVED_FACTS_CHANGED_RECONCILE");
  const stable = (pairs: unknown[]) =>
    canonicalJson(
      pairs
        .map((v) => {
          const p = v as Record<string, unknown>;
          return {
            id: p.id,
            sourceTagId: p.sourceTagId,
            targetTagId: p.targetTagId,
            type: p.type,
            meta: p.meta,
          };
        })
        .sort((a, b) => String(a.id).localeCompare(String(b.id))),
    );
  if (stable(receipt.pairs) !== stable(observed.pairs))
    throw new BricksLogError("SAVED_FACTS_CHANGED_RECONCILE");
}
