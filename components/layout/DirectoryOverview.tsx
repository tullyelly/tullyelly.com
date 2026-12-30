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
  chart?: ReactNode;
  selection?: OverviewSelection;
}) {
  const facts = stats
    .filter(({ value }) => value != null && value !== "" && value !== false)
    .slice(0, 4);
  return (
    <OverviewContext.Provider value={chart ? selection : undefined}>
      <div
        className={
          chart
            ? "grid min-w-0 items-start gap-y-2 pt-1 wrap-anywhere lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:grid-rows-[auto_1fr] lg:gap-x-6"
            : "min-w-0 pt-1 wrap-anywhere"
        }
      >
        <div className="min-w-0 space-y-2">
          <PageIntro
            compactProductionLink
            title={title}
            description={description}
            actions={actions}
            titleClassName="md:text-3xl"
            className="space-y-1 pt-0 md:pt-0 [&>p]:text-base [&>p]:leading-6"
          />
          {facts.length > 0 && (
            <section aria-label={statsLabel}>
              <StatGrid
                variant="segmented"
                columns={
                  chart
                    ? 2
                    : facts.length === 4
                      ? 4
                      : facts.length === 3
                        ? 3
                        : 2
                }
                className={
                  facts.length === 1
                    ? "grid-cols-1"
                    : chart && facts.length === 3
                      ? "[&>:last-child]:col-span-2"
                      : undefined
                }
                ariaLabel={statsLabel}
              >
                {facts.map((stat) => (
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
          )}
        </div>
        {chart && (
          <>
            <div className="@container min-w-0 lg:col-start-2 lg:row-start-1 lg:row-span-2">
              {chart}
            </div>
            <OverviewDetails />
          </>
        )}
      </div>
    </OverviewContext.Provider>
  );
}
