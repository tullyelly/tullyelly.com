import OverviewProfileLink from "@/components/directory/OverviewProfileLink";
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
      overview
      items={rows.map((r) => ({
        id: r.tag,
        name: r.name,
        value: r.count,
        selectedLink: (
          <OverviewProfileLink
            directory="/cardattack/homies"
            href={r.href}
            className="link-blue text-sm font-normal"
          >
            #{r.tag}
          </OverviewProfileLink>
        ),
        detail: `${r.chronicleCount} distinct Chronicle${r.chronicleCount === 1 ? "" : "s"}`,
      }))}
      unit="mentions"
      title="Chronicle mentions"
      scope="Top ten across all published Chronicles, independent of directory filters."
      testId="homie-tag-usage-chart"
      empty="No homie tags have been used in published Chronicles yet."
    />
  );
}
