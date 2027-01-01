import { z } from "zod";
import { defineCapture, dated, lot, note } from "./card-capture";
const answer = z.enum(["positive", "negative", "neutral"]).optional();
const detail = z.strictObject({
  ...dated,
  venue: z.enum(["hobby", "retail"]),
  notes: note.optional(),
  reference: note.optional(),
  specialties: note.optional(),
  variety: note.optional(),
  waxPrice: note.optional(),
  singlesPrice: note.optional(),
  boxPrice: note.optional(),
  seating: z.boolean().optional(),
  teamBoxes: z.boolean().optional(),
  dollarBoxes: z.boolean().optional(),
  score: z.number().min(1).max(10).optional(),
  recommendation: z.enum(["road-trip", "in-town", "nearby", "once"]).optional(),
  answers: z
    .strictObject({
      dig: answer,
      singles: answer,
      wax: answer,
      "set-building": answer,
      experience: answer,
    })
    .optional(),
  acquisition: lot.optional(),
});
export const shopCapture = defineCapture("card.lcs.save.v1", detail);
type Visit = z.infer<typeof detail>;
export function shopSummary(
  visits: Visit[],
  filter: {
    subject: string;
    strength?: keyof NonNullable<Visit["answers"]>;
    recommendation?: Visit["recommendation"];
  },
) {
  const history = visits
    .filter((v) => v.subject === filter.subject)
    .sort((a, b) => b.on.localeCompare(a.on) || b.stop - a.stop);
  const answers = new Map<string, { on: string; value: string }>();
  for (const v of history)
    for (const [key, value] of Object.entries(v.answers ?? {}))
      if (value && !answers.has(key)) answers.set(key, { on: v.on, value });
  const verdict = history.find((v) => v.recommendation);
  if (
    (filter.strength && answers.get(filter.strength)?.value !== "positive") ||
    (filter.recommendation && filter.recommendation !== verdict?.recommendation)
  )
    return null;
  return {
    history,
    answers,
    verdict,
    score: history.find((v) => v.score !== undefined),
  };
}
