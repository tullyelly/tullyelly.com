import { z } from "zod";
import { dated, defineCapture } from "./card-capture";
const assessment = z.enum(["positive", "neutral", "negative"]);
const trade = z.strictObject({
  subject: z.uuid(),
  tradeId: z.string().regex(/^(?:pif)?[1-9]\d*$/),
});
const detail = z.strictObject({
  ...dated,
  citySlug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  state: z.string().regex(/^[A-Z]{2}$/),
  score: z.number().min(1).max(10).optional(),
  verdict: assessment.optional(),
  answers: z
    .strictObject({
      service: assessment.optional(),
      wait: assessment.optional(),
      convenience: assessment.optional(),
    })
    .optional(),
  trades: z
    .array(trade)
    .max(100)
    .default([])
    .refine(
      (rows) =>
        new Set(rows.map((t) => t.subject.toLowerCase())).size ===
          rows.length &&
        new Set(rows.map((t) => t.tradeId)).size === rows.length,
    ),
});
export const postalCapture = defineCapture("experience.postal.save.v1", detail);
