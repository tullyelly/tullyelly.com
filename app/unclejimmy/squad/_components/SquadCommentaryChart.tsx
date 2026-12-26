"use client";
import { Comparison } from "@/components/charts/Comparison";
type Row = { tag_name: string; comment_count: number };
export default function SquadCommentaryChart({ rows }: { rows: Row[] }) {
  const sorted = [...rows].sort(
    (a, b) =>
      b.comment_count - a.comment_count ||
      a.tag_name.localeCompare(b.tag_name, "en-US"),
  );
  const seen = new Map<string, number>();
  return (
    <Comparison
      items={sorted.map((r) => {
        const name = r.tag_name || "No identity";
        const occurrence = (seen.get(name) ?? 0) + 1;
        seen.set(name, occurrence);
        return { id: name + "-" + occurrence, name, value: r.comment_count };
      })}
      unit="comments"
      title="Squad commentary"
      scope="All comments by identity. Ties are alphabetical."
      testId="squad-commentary-chart"
      empty="No commentary has been logged yet."
    />
  );
}
