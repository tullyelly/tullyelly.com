import { z } from "zod";

export const writerGroupsV1 = {
  experiences: [
    "card.lcs.save.v1",
    "experience.meal.save.v1",
    "experience.antique.save.v1",
    "experience.postal.save.v1",
    "experience.play.save.v1",
    "experience.listen.save.v1",
  ],
  collections: ["card.trade.save.v1", "card.sets.save.v1", "card.link.save.v1"],
  relationships: ["cardattack.memberships.add.v1"],
} as const;
export const pilot = z.enum(["card.lcs.save.v1", "experience.postal.save.v1"]);
export type Pilot = z.infer<typeof pilot>;
export const approvals = z
  .strictObject({
    "card.lcs.save.v1": z.uuid().optional(),
    "experience.postal.save.v1": z.uuid().optional(),
  })
  .refine(
    (a) =>
      !a["card.lcs.save.v1"] ||
      a["card.lcs.save.v1"] !== a["experience.postal.save.v1"],
  );
export function requireApproval(
  operation: unknown,
  original: unknown,
  current: unknown,
) {
  const key = pilot.parse(operation);
  const token = approvals.parse(original)[key];
  if (!token || approvals.parse(current)[key] !== token)
    throw Error("OPERATION_DISABLED");
  return token;
}
export const pilotSql = {
  "card.lcs.save.v1": {
    ready: "SELECT experiences_api.lcs_ready_v1() AS approval",
    save: "SELECT experiences_api.lcs_save_v1($1::uuid,$2::jsonb,$3::text) AS result",
    read: "SELECT receipt,verified FROM experiences_api.lcs_read_v1($1::uuid,$2::jsonb)",
    commit:
      "SELECT experiences_api.lcs_commit_v1($1::uuid,$2::text) AS allowed",
  },
  "experience.postal.save.v1": {
    ready: "SELECT experiences_api.postal_ready_v1() AS approval",
    save: "SELECT experiences_api.postal_save_v1($1::uuid,$2::jsonb,$3::text) AS result",
    read: "SELECT receipt,verified FROM experiences_api.postal_read_v1($1::uuid,$2::jsonb)",
    commit:
      "SELECT experiences_api.postal_commit_v1($1::uuid,$2::text) AS allowed",
  },
} as const satisfies Record<Pilot, object>;
