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
export const shopCapture = defineCapture(
  "card.lcs.save.v1",
  detail,
  "SELECT dojo.xp_lcs_save_v1($1::uuid,$2::jsonb,$3::text) AS result",
  `SELECT r.response AS receipt, r.digest=sha256(convert_to(($2::jsonb)::text,'UTF8')) AND EXISTS(
 SELECT FROM dojo.xp_visit v JOIN dojo.xp_shop_report s USING(event) WHERE v.event=(r.response->>'id')::uuid AND v.subject=($2::jsonb->>'subject')::uuid AND v.day=(r.response->>'on')::date AND s.venue=$2::jsonb->>'venue' AND (r.response->>'lot' IS NULL OR EXISTS(SELECT FROM dojo.xp_lot l WHERE l.visit=v.event AND l.id=(r.response->>'lot')::bigint))
) AS verified FROM (SELECT $1::uuid AS request_id) q LEFT JOIN dojo.xp_lcs_receipt r USING(request_id)`,
);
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
