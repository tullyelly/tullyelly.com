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
export const setCapture = defineCapture("card.sets.save.v1", detail);
