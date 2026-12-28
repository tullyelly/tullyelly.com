"use client";
import {
  OverviewContext,
  OverviewDetails,
  type OverviewSelection,
} from "@/components/charts/OverviewSelection";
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
  selection,
}: {
  title: string;
  description: string;
  actions?: ReactNode;
  stats: ReadonlyArray<{ label: string; value: ReactNode }>;
  statsLabel: string;
  chart: ReactNode;
  selection?: OverviewSelection;
}) {
  return (
    <OverviewContext.Provider value={selection}>
      <div className="grid min-w-0 items-start gap-y-2 pt-1 wrap-anywhere lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:grid-rows-[auto_1fr] lg:gap-x-6">
        <div className="min-w-0 space-y-2">
          <PageIntro
            compactProductionLink
            title={title}
            description={description}
            actions={actions}
            titleClassName="md:text-3xl"
            className="space-y-1 pt-0 md:pt-0 [&>p]:text-base [&>p]:leading-6"
          />
          <section aria-label={statsLabel}>
            <StatGrid variant="segmented" columns={2} ariaLabel={statsLabel}>
              {stats.map((stat) => (
                <Stat
                  key={stat.label}
                  {...stat}
                  variant="segmented"
                  className="py-1.5"
                  valueClassName="mt-0.5"
                />
              ))}
            </StatGrid>
          </section>
        </div>
        <div className="@container min-w-0 lg:col-start-2 lg:row-start-1 lg:row-span-2">
          {chart}
        </div>
        <OverviewDetails />
      </div>
    </OverviewContext.Provider>
  );
}
