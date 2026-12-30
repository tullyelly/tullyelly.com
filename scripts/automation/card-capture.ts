import { createHash } from "node:crypto";
import { z } from "zod";
import { executeVerifiedWrite, type ProtectedContext } from "./engine";

export const note = z.string().trim().min(1).max(500);
export const count = z.int().positive().max(2147483647);
export const lot = z.strictObject({ key: note, quantity: count.optional() });
export const dated = { on: z.iso.date(), subject: z.uuid(), stop: count };

// Imported only by fixed operation adapters. No transport registration or runtime credentials.
export function defineCapture<T>(
  operation: string,
  input: z.ZodType<T>,
  save: string,
  read: string,
) {
  const envelope = z.strictObject({
    operation: z.literal(operation),
    requestId: z.uuid(),
    input,
  });
  async function execute(context: ProtectedContext, raw: unknown) {
    const request = envelope.parse(raw);
    if (!context.development) throw Error("DEVELOPMENT_ONLY");
    const { requestId } = request;
    const payload = JSON.stringify(request.input);
    const fingerprint = createHash("sha256")
      .update(JSON.stringify(request))
      .digest("hex");
    const receipt = z.strictObject({
      ok: z.literal(true),
      requestId: z.literal(requestId),
      fingerprint: z.literal(fingerprint),
      id: z.uuid(),
      on: z.literal(z.object({ on: z.iso.date() }).parse(request.input).on),
      lot: z
        .string()
        .regex(/^[1-9]\d*$/)
        .nullable(),
      outcome: z.literal("saved"),
    });
    await context.authorize(true);
    await context.checkArtifact();
    context.audit({ operation, requestId, outcome: "attempt" });
    return executeVerifiedWrite(context, {
      operation,
      requestId,
      async save(db) {
        return receipt.parse(
          (await db.query(save, [requestId, payload, fingerprint])).rows[0]
            ?.result,
        );
      },
      async commitCheck(db) {
        await context.inspect(db);
      },
      async read() {
        await context.authorize(false);
        await context.checkArtifact();
        const db = await context.open();
        try {
          await db.query("BEGIN READ ONLY");
          await context.inspect(db);
          const row = (await db.query(read, [requestId, payload])).rows[0];
          if (
            !row ||
            !(row.receipt === null || (row.receipt && row.verified === true))
          )
            throw Error("RECONCILE");
          if (row.receipt !== null) receipt.parse(row.receipt);
          await db.query("COMMIT");
          return row;
        } finally {
          await db.end();
        }
      },
      verify(expected, observed) {
        if (
          !observed.verified ||
          JSON.stringify(receipt.parse(expected)) !==
            JSON.stringify(receipt.parse(observed.receipt))
        )
          throw Error("READBACK_MISMATCH");
      },
      audit: (r) => ({ id: r.id }),
    });
  }
  return { envelope, execute };
}
