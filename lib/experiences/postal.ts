import { z } from "zod";
import type { ReaderSource } from "./reader";

// Only consume approved office slugs and published passage metadata. Drop extra columns.
const story = z.object({
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  on: z.iso.date(),
  published: z.boolean(),
  verified: z.boolean(),
  ordinal: z.int().positive().nullable(),
});
const stop = z.object({
  id: z.uuid(),
  on: z.iso.date(),
  citySlug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  state: z.string().regex(/^[A-Z]{2}$/),
  public: z.boolean(),
  stories: z.array(story),
});
export function postalHistory(raw: unknown) {
  const states = new Map<string, number>();
  const offices = new Map<string, ReaderSource["entries"]>();
  const seen = new Set<string>();
  for (const v of z.array(stop).parse(raw)) {
    if (!v.public) continue;
    if (seen.has(v.id))
      throw Error("Group postal associations by visit before projection");
    seen.add(v.id);
    const entries = offices.get(v.citySlug) ?? [];
    entries.push({
      id: v.id,
      on: v.on,
      public: true,
      title: "Post office visit",
      kind: "visit",
      stories: v.stories
        .filter((s) => s.published)
        .map((s) => ({ ...s, title: "Chronicle" })),
    });
    offices.set(v.citySlug, entries);
    states.set(v.state, (states.get(v.state) ?? 0) + 1);
  }
  for (const entries of offices.values())
    entries.sort((a, b) => b.on.localeCompare(a.on));
  return { states, offices };
}
