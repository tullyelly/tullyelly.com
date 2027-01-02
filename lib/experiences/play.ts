import { z } from "zod";
import type { ReaderSource } from "./reader";

const session = z.object({
  id: z.uuid(),
  on: z.iso.date(),
  public: z.boolean(),
  run: z.uuid().nullable(),
  minutes: z.int().positive().nullable(),
  completed: z.boolean().nullable(),
  platform: z.string().nullable(),
});
// Input is scoped to one approved game. Never project companion labels or private journal text.
export function gameHistory(
  game: Omit<ReaderSource, "collection" | "entries" | "criteria">,
  rows: unknown,
  links: ReadonlyMap<string, ReaderSource["stories"]>,
): ReaderSource {
  const seen = new Set<string>();
  const runs = new Map<string, number>();
  const entries = z
    .array(session)
    .parse(rows)
    .filter((s) => s.public)
    .sort((a, b) => a.on.localeCompare(b.on))
    .map((s) => {
      if (seen.has(s.id)) throw Error("Group links by play session");
      seen.add(s.id);
      if (s.run && !runs.has(s.run)) runs.set(s.run, runs.size + 1);
      return {
        id: s.id,
        on: s.on,
        public: true,
        kind: "action" as const,
        title: [
          "Play session",
          s.run && "Playthrough " + runs.get(s.run),
          s.platform,
          s.minutes && s.minutes + " min",
          s.completed && "Completed",
        ]
          .filter(Boolean)
          .join(" · "),
        stories: links.get(s.id) ?? [],
      };
    });
  return {
    ...game,
    collection: "save-point",
    criteria: ["gameplay", "story", "graphics", "replayability", "value"],
    entries,
  };
}
