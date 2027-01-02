import { z } from "zod";
import type { ReaderSource } from "./reader";

// One kit per batch. Imported days without a change have null status.
const day = z.object({
  id: z.uuid(),
  on: z.iso.date(),
  bags: z.string().trim().min(1),
  public: z.boolean(),
  status: z.enum(["finished", "in-progress"]).nullable(),
});
export function buildHistory(
  raw: unknown,
  links: ReadonlyMap<string, ReaderSource["stories"]>,
) {
  const days = z
    .array(day)
    .parse(raw)
    .filter((d) => d.public)
    .sort((a, b) => b.on.localeCompare(a.on));
  if (
    new Set(days.map((d) => d.on)).size !== days.length ||
    new Set(days.map((d) => d.id)).size !== days.length
  )
    throw Error("Group each build day before projection");
  const entries: ReaderSource["entries"] = days.map((d) => ({
    id: d.id,
    on: d.on,
    public: true,
    kind: "action",
    title: "Bags: " + d.bags,
    stories: links.get(d.id) ?? [],
  }));
  return {
    entries,
    status: days.find((d) => d.status !== null)?.status ?? null,
  };
}
