import { z } from "zod";
import { defineCapture, dated, count, note } from "./card-capture";
const balance = z.int().nonnegative().max(2147483647);
const detail = z
  .strictObject({
    ...dated,
    slug: note,
    capacity: count,
    baseId: count.nullable(),
    expected: balance.nullable(),
    mode: z.enum(["add", "replace"]),
    value: balance,
    reason: note.optional(),
    score: z.number().min(1).max(10).optional(),
  })
  .refine((p) => {
    if (
      (p.baseId === null) !== (p.expected === null) ||
      (p.mode === "add" && p.expected === null)
    )
      return false;
    const result = p.mode === "add" ? (p.expected ?? 0) + p.value : p.value;
    return result <= p.capacity && result !== p.expected;
  }, "Check starting balance and checklist capacity");
export const setCapture = defineCapture(
  "card.sets.save.v1",
  detail,
  "SELECT dojo.xp_sets_save_v1($1::uuid,$2::jsonb,$3::text) AS result",
  `SELECT r.response AS receipt, r.digest=sha256(convert_to(($2::jsonb)::text,'UTF8')) AND EXISTS(
 SELECT FROM dojo.xp_set_change c JOIN dojo.set_collector_snapshot s ON s.id=c.snapshot WHERE c.event=(r.response->>'id')::uuid AND s.snapshot_date=(r.response->>'on')::date AND c.previous_count IS NOT DISTINCT FROM ($2::jsonb->>'expected')::integer AND c.owned=CASE WHEN $2::jsonb->>'mode'='add' THEN c.previous_count ELSE 0 END+($2::jsonb->>'value')::integer
) AS verified FROM (SELECT $1::uuid AS request_id) q LEFT JOIN dojo.xp_sets_receipt r USING(request_id)`,
);
