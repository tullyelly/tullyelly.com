import { z } from "zod";
import { defineCapture, dated, lot, note } from "./card-capture";
const identity = {
  ...dated,
  tradeId: z.string().regex(/^[1-9]\d*$/),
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
export const tradeCapture = defineCapture(
  "card.trade.save.v1",
  detail,
  "SELECT dojo.xp_trade_save_v1($1::uuid,$2::jsonb,$3::text) AS result",
  `SELECT r.response AS receipt, r.digest=sha256(convert_to(($2::jsonb)::text,'UTF8')) AND EXISTS(
 SELECT FROM dojo.xp_event e LEFT JOIN dojo.xp_milestone m ON m.event=e.id LEFT JOIN dojo.xp_processing a ON a.event=e.id WHERE e.id=(r.response->>'id')::uuid AND e.subject=($2::jsonb->>'subject')::uuid AND e.occurred_on=(r.response->>'on')::date AND coalesce(m.side,a.action)=$2::jsonb->>'action'
) AS verified FROM (SELECT $1::uuid AS request_id) q LEFT JOIN dojo.xp_trade_receipt r USING(request_id)`,
);
