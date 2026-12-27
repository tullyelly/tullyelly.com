import { Card } from "@ui";
import SectionHeader from "@/components/layout/SectionHeader";
import type { HomieTagUsageDatum } from "./HomieTagUsageChart";
import HomieTagUsageChart from "./HomieTagUsageChart";

export default function HomieTagUsageSummary({
  rows,
}: {
  rows: HomieTagUsageDatum[];
}) {
  return (
    <section aria-labelledby="homie-tag-usage-title" className="space-y-4">
      <SectionHeader
        id="homie-tag-usage-title"
        title="Top Chronicle homie tags"
        description="Published MDX mentions matched to the homie directory."
      />

      <Card as="div" className="min-w-0 p-4 md:p-5">
        <HomieTagUsageChart rows={rows} />
      </Card>
    </section>
  );
}
