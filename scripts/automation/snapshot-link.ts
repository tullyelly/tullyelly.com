import { z } from "zod";
import { defineCapture, count, note } from "./card-capture";
const id = z.string().regex(/^[1-9]\d{0,18}$/);
const base = {
  snapshot: id,
  owner: id,
  on: z.iso.date(),
  sortedOn: z.iso.date().optional(),
  family: z.enum(["homie", "clan", "category", "set"]),
  quantity: count.optional(),
  balance: z.int().nonnegative(),
  expectedLinks: z.int().nonnegative(),
};
const detail = z
  .union([
    z.strictObject({ ...base, lot: id, key: note }),
    z.strictObject({
      ...base,
      external: z.strictObject({
        kind: z.enum(["gift", "private", "online"]),
        key: note,
        on: z.iso.date(),
      }),
    }),
  ])
  .refine(
    (p) =>
      (p.sortedOn ?? p.on) <= p.on &&
      (!("external" in p) || p.external.on <= (p.sortedOn ?? p.on)),
  );
export const linkCapture = defineCapture("card.link.save.v1", detail);
