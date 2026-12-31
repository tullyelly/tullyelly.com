import { z } from "zod";
import { dated, count, defineCapture, note } from "./card-capture";

const assessment = z.enum(["positive", "neutral", "negative"]);
const session = z
  .strictObject({
    ...dated,
    action: z.literal("session"),
    run: z.uuid().optional(),
    newRun: note.optional(),
    platform: note.optional(),
    minutes: count.optional(),
    completed: z.boolean().optional(),
    companions: z.array(note).max(40).default([]),
    achievement: note.optional(),
    progress: note.optional(),
  })
  .refine(
    (s) =>
      !(s.run && s.newRun) &&
      new Set(s.companions).size === s.companions.length,
  );
const review = z
  .strictObject({
    subject: dated.subject,
    on: dated.on,
    action: z.literal("review"),
    guest: z.uuid().optional(),
    newLabel: note.optional(),
    change: z
      .strictObject({
        opinion: z.uuid(),
        expectedRevision: count,
        reason: note,
      })
      .optional(),
    score: z.number().min(1).max(10).optional(),
    verdict: assessment.optional(),
    answers: z
      .strictObject({
        gameplay: assessment.optional(),
        story: assessment.optional(),
        graphics: assessment.optional(),
        replayability: assessment.optional(),
        value: assessment.optional(),
      })
      .optional(),
  })
  .refine(
    (r) =>
      (!r.newLabel || (!!r.guest && !r.change)) &&
      !!(r.score || r.verdict || Object.keys(r.answers ?? {}).length),
  );
export const playCapture = defineCapture(
  "experience.play.save.v1",
  z.discriminatedUnion("action", [session, review]),
);
