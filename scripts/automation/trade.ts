import { z } from "zod";
import { defineCapture, dated, lot, note } from "./card-capture";
const identity = {
  ...dated,
  tradeId: z.string().regex(/^(?:pif)?[1-9]\d*$/),
  partner: z.string().regex(/^[1-9]\d*$/),
};
const detail = z.union([
  z.strictObject({ ...identity, action: z.enum(["sent", "archived"]) }),
  z.strictObject({
    ...identity,
    action: z.literal("received"),
    acquisition: lot.optional(),
  }),
  z.strictObject({
    ...identity,
    action: z.enum(["sorting", "finished", "discovery"]),
    notes: note.optional(),
    related: z.uuid().optional(),
  }),
]);
export const tradeCapture = defineCapture("card.trade.save.v1", detail);
