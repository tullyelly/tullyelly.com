import type { ReactNode } from "react";
import { Stat, StatGrid } from "@/components/ui/StatGrid";
import PageIntro from "./PageIntro";

export default function DirectoryOverview({
  title,
  description,
  actions,
  stats,
  statsLabel,
  chart,
}: {
  title: string;
  description: string;
  actions?: ReactNode;
  stats: ReadonlyArray<{ label: string; value: ReactNode }>;
  statsLabel: string;
  chart: ReactNode;
}) {
  return (
    <div className="grid min-w-0 items-start gap-4 pt-4 wrap-anywhere lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-8">
      <div className="min-w-0 space-y-4">
        <PageIntro
          title={title}
          description={description}
          actions={actions}
          className="space-y-2 pt-0 md:pt-0"
        />
        <section aria-label={statsLabel}>
          <StatGrid variant="segmented" columns={2} ariaLabel={statsLabel}>
            {stats.map((stat) => (
              <Stat
                key={stat.label}
                {...stat}
                variant="segmented"
                className="py-2"
              />
            ))}
          </StatGrid>
        </section>
      </div>
      <div className="@container min-w-0">{chart}</div>
    </div>
  );
}
