import type { ReaderSource } from "./reader";
// Supply authorized event heads and only reviewed public facts to the shared reader.
type Entry = ReaderSource["entries"][number];
type Find = {
  line: number;
  title: string;
  acquired?: boolean | null;
  booth?: string;
  public: boolean;
};
export function antiqueHistory(visits: (Entry & { finds: Find[] })[]) {
  const details = new Map<
    string,
    { line: number; title: string; booth?: string; acquired?: boolean | null }[]
  >();
  const entries: Entry[] = [];
  for (const v of visits) {
    if (!v.public) continue;
    if (details.has(v.id)) throw Error("Group finds by original visit");
    const finds = v.finds
      .filter((f) => f.public)
      .map(({ line, title, booth, acquired }) => ({
        line,
        title,
        booth,
        acquired,
      }));
    if (new Set(finds.map((f) => f.line)).size !== finds.length)
      throw Error("Duplicate find");
    details.set(v.id, finds);
    entries.push({
      id: v.id,
      on: v.on,
      title: v.title,
      public: true,
      kind: "visit",
      stories: v.stories.filter((s) => s.published),
    });
  }
  return { entries: entries.sort((a, b) => b.on.localeCompare(a.on)), details };
}
