"use client";
import { Comparison } from "@/components/charts/Comparison";
export type HomieTagUsageDatum = {
  tag: string;
  name: string;
  count: number;
  chronicleCount: number;
  href: string;
};
export default function HomieTagUsageChart({
  rows,
}: {
  rows: HomieTagUsageDatum[];
}) {
  return (
    <Comparison
      items={rows.map((r) => ({
        id: r.tag,
        name: r.name,
        value: r.count,
        detail: `#${r.tag} in ${r.chronicleCount} distinct Chronicle${r.chronicleCount === 1 ? "" : "s"}`,
      }))}
      unit="mentions"
      title="Homie mentions"
      scope="Top ten across all published Chronicles, independent of directory filters."
      testId="homie-tag-usage-chart"
      dataHref="#homie-tag-details"
      empty="No homie tags have been used in published Chronicles yet."
    />
  );
}
