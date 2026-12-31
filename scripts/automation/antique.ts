import { z } from "zod";
import { dated, defineCapture, note, count } from "./card-capture";
const answer = z.enum(["positive", "neutral", "negative"]);
const find = z
  .strictObject({
    title: note,
    booth: note.optional(),
    issue: note.optional(),
    condition: note.optional(),
    specialty: note.optional(),
    acquired: z.boolean().optional(),
    price: z
      .string()
      .regex(/^(0|[1-9]\d{0,9})(\.\d{1,2})?$/)
      .optional(),
    currency: z
      .string()
      .regex(/^[A-Z]{3}$/)
      .optional(),
  })
  .refine(
    (f) => (f.price === undefined) === (f.currency === undefined),
    "Price needs its currency",
  );
const visit = z
  .strictObject({
    ...dated,
    action: z.literal("visit"),
    specialty: note.optional(),
    purchased: z.boolean().optional(),
    booths: z.array(note).max(100).default([]),
    finds: z.array(find).max(100).default([]),
    score: z.number().min(1).max(10).optional(),
    verdict: answer.optional(),
    answers: z
      .strictObject({
        digging: answer.optional(),
        variety: answer.optional(),
        atmosphere: answer.optional(),
        value: answer.optional(),
      })
      .optional(),
  })
  .refine(
    (v) => v.purchased !== false || !v.finds.some((f) => f.acquired),
    "Confirm whether a purchase occurred",
  );
const link = {
  action: z.literal("link"),
  on: dated.on,
  subject: dated.subject,
  visit: z.uuid(),
  line: count,
};
export const antiqueCapture = defineCapture(
  "experience.antique.save.v1",
  z.union([
    visit,
    z
      .strictObject({ ...link, related: z.uuid() })
      .refine((v) => v.related.toLowerCase() !== v.visit.toLowerCase()),
    z.strictObject({
      ...link,
      gallery: z
        .string()
        .regex(
          /^\/images\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.(?:webp|png|jpe?g)$/,
        ),
    }),
  ]),
);
