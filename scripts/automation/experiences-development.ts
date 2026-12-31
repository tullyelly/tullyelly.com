import { z } from "zod";
import type { ProtectedContext } from "./engine";
import { shopCapture } from "./shop";
import { postalCapture } from "./postal";
export const experiencesEnvelope = z.union([
  shopCapture.envelope,
  postalCapture.envelope,
]);
export async function executeExperiences(
  context: ProtectedContext,
  raw: unknown,
) {
  if (!context.development) throw Error("DEVELOPMENT_ONLY");
  const request = experiencesEnvelope.parse(raw);
  switch (request.operation) {
    case "card.lcs.save.v1":
      return shopCapture.execute(context, request);
    case "experience.postal.save.v1":
      return postalCapture.execute(context, request);
    default:
      throw Error("UNSUPPORTED_OPERATION");
  }
}
