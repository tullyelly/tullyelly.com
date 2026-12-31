import { z } from "zod";
import type { ProtectedContext } from "./engine";
import { shopCapture } from "./shop";
import { requireLcsReady } from "./lcs-gate";

export const lcsEnvelope = z.union([
  z.strictObject({ operation: z.literal("health.v1") }),
  shopCapture.envelope,
]);

export async function executeLcsDevelopment(
  context: ProtectedContext,
  raw: unknown,
) {
  if (!context.development) throw Error("DEVELOPMENT_ONLY");
  const request = lcsEnvelope.parse(raw);
  if (request.operation !== "health.v1")
    return shopCapture.execute(context, request);
  await context.authorize(false);
  await context.checkArtifact();
  context.audit({ operation: request.operation, outcome: "attempt" });
  const db = await context.open();
  try {
    await db.query("BEGIN READ ONLY");
    await context.inspect(db);
    await requireLcsReady(db);
    await context.authorize(false);
    await db.query("COMMIT");
    context.audit({ operation: request.operation, outcome: "verified" });
    return { ready: true, environment: "development" };
  } finally {
    await db.end();
  }
}
