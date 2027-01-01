import { z } from "zod";
import { count, dated, defineCapture, note } from "./card-capture";

const vote = z.enum(["positive", "negative", "neutral"]);
const review = z
  .strictObject({
    score: z.number().min(1).max(10).optional(),
    verdict: vote.optional(),
    answers: z
      .strictObject({
        build: vote.optional(),
        display: vote.optional(),
        creativity: vote.optional(),
        figures: vote.optional(),
        value: vote.optional(),
      })
      .optional(),
  })
  .refine(
    (r) => !!(r.score || r.verdict || Object.keys(r.answers ?? {}).length),
  );
const labels = z.array(note).max(50).default([]);
const detail = z
  .strictObject({
    subject: dated.subject,
    on: dated.on,
    legoId: z.string().regex(/^[0-9]{4,7}$/),
    newKit: z
      .strictObject({
        name: note,
        tag: note.optional(),
        pieces: count.optional(),
      })
      .optional(),
    bags: note,
    status: z.enum(["finished", "in-progress"]),
    replace: z
      .strictObject({
        expectedBags: note,
        revision: z.int().nonnegative().max(2147483646),
      })
      .optional(),
    review: review.optional(),
    participants: labels,
    themes: labels,
    images: z
      .array(
        z
          .string()
          .max(500)
          .regex(
            /^\/images\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.(?:webp|png|jpe?g)$/,
          ),
      )
      .max(50)
      .default([]),
  })
  .refine((b) => !(b.newKit && b.replace));
export const buildCapture = defineCapture("experience.build.save.v1", detail);
