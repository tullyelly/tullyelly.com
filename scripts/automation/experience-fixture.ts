/** Development conformance adapter. No host registration, database deployment or CLI. */
import { createHash } from "node:crypto";
import { z } from "zod";
import { executeVerifiedWrite, type ProtectedContext } from "./engine";
import { outcomeSchema, collection } from "../../lib/experiences/capture";

export const fixtureEnvelope = z.strictObject({
  operation: z.literal("experience.fixture.log.v1"),
  requestId: z.uuid(),
  input: z.strictObject({
    version: z.literal(1),
    collection,
    subject: z.uuid(),
    on: z.iso.date(),
    stop: z.int().positive(),
  }),
});
const receiptSchema = z.strictObject({
  ok: z.literal(true),
  fingerprint: z.string().length(64),
  outcome: z.literal("saved"),
  result: outcomeSchema,
});
const observedSchema = z.union([
  z.strictObject({ receipt: z.null(), fact: z.null() }),
  z.strictObject({
    receipt: receiptSchema,
    fact: fixtureEnvelope.shape.input.extend({ event: z.uuid() }),
  }),
]);
export async function executeFixture(context: ProtectedContext, raw: unknown) {
  const request = fixtureEnvelope.parse(raw);
  if (!context.development) throw Error("DEVELOPMENT_ONLY");
  const { operation, requestId, input } = request;
  const fingerprint = createHash("sha256")
    .update(JSON.stringify(request))
    .digest("hex");
  await context.authorize(true);
  await context.checkArtifact();
  context.audit({ operation, requestId, outcome: "attempt" });
  function checked(value: unknown) {
    const receipt = receiptSchema.parse(value);
    if (
      receipt.fingerprint !== fingerprint ||
      receipt.result.actionId !== requestId ||
      receipt.result.on !== input.on
    )
      throw Error("REQUEST_ID_CONFLICT");
    return receipt;
  }
  return executeVerifiedWrite(context, {
    operation,
    requestId,
    async save(db) {
      const result = await db.query(
        "SELECT experience_fixture.log_v1($1::uuid,$2::jsonb,$3::text) AS result",
        [requestId, JSON.stringify(input), fingerprint],
      );
      return checked(result.rows[0]?.result);
    },
    async commitCheck(db) {
      const check = await db.query(
        "SELECT experience_fixture.commit_check_v1() AS ready",
      );
      if (check.rows[0]?.ready !== true) throw Error("REVOKED");
    },
    async read() {
      await context.authorize(false);
      await context.checkArtifact();
      const db = await context.open();
      try {
        await db.query("BEGIN READ ONLY");
        await context.inspect(db);
        const response = await db.query(
          "SELECT experience_fixture.read_v1($1::uuid) AS result",
          [requestId],
        );
        const observed = observedSchema.parse(response.rows[0]?.result);
        await db.query("COMMIT");
        return observed;
      } finally {
        await db.end();
      }
    },
    verify(expected, value) {
      const observed = observedSchema.parse(value);
      const receipt = checked(expected);
      if (
        !observed.receipt ||
        JSON.stringify(observed.receipt) !== JSON.stringify(receipt) ||
        JSON.stringify(observed.fact) !==
          JSON.stringify({ ...input, event: receipt.result.event })
      )
        throw Error("READBACK_MISMATCH");
    },
    audit: () => ({ version: 1 }),
  });
}
