import { createHash } from "node:crypto";
import { z } from "zod";

export class BricksLogError extends Error {
  constructor(public readonly code: string) {
    super(code);
  }
}
const text = z
  .string()
  .trim()
  .min(1)
  .max(500)
  .refine((value) => !/[\u0000-\u001f\u007f]/.test(value));
const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const d = new Date(`${value}T00:00:00Z`);
    return (
      Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === value
    );
  });
export const bricksLogSchema = z
  .object({
    legoId: z.string().regex(/^\d{4,7}$/),
    buildDate: date,
    bags: text,
    status: z.enum(["finished", "in-progress"]),
    setName: text.optional(),
    tag: text.optional(),
    pieceCount: z.number().int().min(0).max(1000000).optional(),
    reviewScore: z.number().min(1).max(10).multipleOf(0.01).optional(),
    replace: z.object({ expectedBags: text }).strict().optional(),
  })
  .strict();
export type BricksLogInput = z.infer<typeof bricksLogSchema>;
export const bricksReadSchema = bricksLogSchema
  .pick({ legoId: true, buildDate: true })
  .extend({ requestId: z.string().uuid().optional() })
  .strict();
export const automationEnvelopeSchema = z.discriminatedUnion("operation", [
  z
    .object({
      version: z.literal(1),
      operation: z.literal("bricks.save.v1"),
      requestId: z.string().uuid(),
      input: bricksLogSchema,
    })
    .strict(),
  z
    .object({
      version: z.literal(1),
      operation: z.literal("bricks.read.v1"),
      input: bricksReadSchema,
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
export type AutomationEnvelope = z.infer<typeof automationEnvelopeSchema>;
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (value && typeof value === "object")
    return `{${Object.keys(value)
      .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
      .map(
        (key) =>
          `${JSON.stringify(key)}:${canonicalJson((value as Record<string, unknown>)[key])}`,
      )
      .join(",")}}`;
  return JSON.stringify(value);
}
/** Stable logical ID, not an authorization token. Retries keep the exact envelope. */
export function bricksRequestId(input: BricksLogInput) {
  const hex = createHash("sha256")
    .update("tullyelly:bricks.save.v1\0")
    .update(canonicalJson(input))
    .digest("hex")
    .slice(0, 32)
    .split("");
  hex[12] = "8";
  hex[16] = ((parseInt(hex[16], 16) & 3) | 8).toString(16);
  const s = hex.join("");
  return `${s.slice(0, 8)}-${s.slice(8, 12)}-${s.slice(12, 16)}-${s.slice(16, 20)}-${s.slice(20)}`;
}
export function safeBricksError(error: unknown) {
  return {
    error:
      error instanceof BricksLogError ? error.code : "AUTOMATION_UNAVAILABLE",
  };
}
const escapeMdx = (value: string) =>
  value
    .replace(/[&<>{}*_`\[\]\\#!|~]/g, (c) => `&#${c.charCodeAt(0)};`)
    .replace(/\u2014/g, ";");
export function bricksMdx(
  input: BricksLogInput,
  receipt?: Record<string, unknown>,
) {
  const name =
    typeof receipt?.set_name === "string"
      ? receipt.set_name
      : (input.setName ?? `LEGO ${input.legoId}`);
  return `<ReleaseSection alterEgo="unclejimmy" bricks="${input.legoId}">\n  ${escapeMdx(name)}; bags: ${escapeMdx(input.bags)} on ${input.buildDate}. The set is ${input.status === "finished" ? "finished" : "still in progress"}.\n</ReleaseSection>`;
}
