import type { HomieTagUsageDatum } from "./HomieTagUsageChart";
import HomieTagUsageChart from "./HomieTagUsageChart";

export default function HomieTagUsageSummary({
  rows,
}: {
  rows: HomieTagUsageDatum[];
}) {
  return (
    <section aria-labelledby="homie-tag-usage-title">
      <h2 className="sr-only" id="homie-tag-usage-title">
        Top Chronicle homie tags
      </h2>
      <HomieTagUsageChart overview rows={rows} />
    </section>
  );
}
