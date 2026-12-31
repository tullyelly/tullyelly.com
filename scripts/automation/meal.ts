import { z } from "zod";
import { dated, defineCapture, note } from "./card-capture";
const answer = z.enum(["positive", "neutral", "negative"]);
const opinion = {
  score: z.number().min(1).max(10).optional(),
  verdict: answer.optional(),
  answers: z
    .strictObject({
      menu: answer.optional(),
      atmosphere: answer.optional(),
      service: answer.optional(),
      cuisine: answer.optional(),
      value: answer.optional(),
    })
    .optional(),
};
const diner = z.discriminatedUnion("who", [
  z.strictObject({ who: z.literal("owner"), ...opinion }),
  z.strictObject({
    who: z.literal("guest"),
    id: z.uuid(),
    newLabel: note.optional(),
    ...opinion,
  }),
]);
const detail = z.strictObject({
  ...dated,
  meal: note.optional(),
  style: note.optional(),
  priceRange: note.optional(),
  occasion: note.optional(),
  diners: z
    .array(diner)
    .max(30)
    .default([])
    .refine(
      (rows) =>
        new Set(
          rows.map((r) => (r.who === "owner" ? "owner" : r.id.toLowerCase())),
        ).size === rows.length,
    ),
  dishes: z
    .array(z.strictObject({ name: note, orderAgain: z.boolean().optional() }))
    .max(100)
    .default([]),
  photos: z
    .array(
      z
        .string()
        .regex(
          /^\/images\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.(?:webp|png|jpe?g)$/,
        ),
    )
    .max(50)
    .default([]),
});
export const mealCapture = defineCapture("experience.meal.save.v1", detail);
