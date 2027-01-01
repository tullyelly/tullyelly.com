import { z } from "zod";
import type { ReaderSource } from "./reader";

const listen = z.object({
  id: z.uuid(),
  on: z.iso.date(),
  public: z.boolean(),
  medium: z.string().nullable(),
});
// Caller supplies one recording's authorized rows. Never join copies to session rows.
export function listeningHistory(
  raw: unknown,
  links: ReadonlyMap<string, ReaderSource["stories"]>,
) {
  const sessions = z
    .array(listen)
    .parse(raw)
    .filter((l) => l.public);
  if (new Set(sessions.map((l) => l.id)).size !== sessions.length)
    throw Error("Group passages by listen");
  const entries: ReaderSource["entries"] = sessions.map((l) => ({
    id: l.id,
    on: l.on,
    kind: "action",
    public: true,
    title: l.medium ? "Listen · " + l.medium : "Listen",
    stories: links.get(l.id) ?? [],
  }));
  return entries;
}

// Only use explicit shelf associations supplied by an authorized shelf reader.
export function linkedCopies(
  recording: string,
  rows: readonly { recording: string; copyId: string }[],
) {
  return [
    ...new Set(
      rows
        .filter((row) => row.recording === recording)
        .map((row) => row.copyId),
    ),
  ];
}
