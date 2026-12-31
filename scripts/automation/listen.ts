import { z } from "zod";
import { dated, count, defineCapture, note } from "./card-capture";
const vote = z.enum(["positive", "neutral", "negative"]);
const review = z
  .strictObject({
    guest: z.uuid().optional(),
    replay: vote.optional(),
    production: vote.optional(),
    score: z.number().min(1).max(10).optional(),
    words: note.optional(),
  })
  .refine((r) => !!(r.replay || r.production || r.score || r.words));
const recording = {
  subject: dated.subject,
  on: dated.on,
  key: z
    .string()
    .max(200)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  newRecording: z
    .strictObject({
      title: note,
      artist: note,
      edition: note.optional(),
      discogsRelease: count.optional(),
      credits: z
        .array(count)
        .max(100)
        .default([])
        .refine((ids) => new Set(ids).size === ids.length),
    })
    .optional(),
};
export const listenCapture = defineCapture(
  "experience.listen.save.v1",
  z.discriminatedUnion("action", [
    z.strictObject({
      ...recording,
      action: z.literal("listen"),
      stop: count,
      medium: note.optional(),
      review: review.optional(),
    }),
    z.strictObject({ ...recording, action: z.literal("review"), review }),
  ]),
);
