"use client";
import { Explorer } from "@/components/charts/Explorer";
import { ChartState } from "@/components/charts/Plots";
import { dated, measured, count } from "@/components/charts/model";
import type {
  SerializableChartRow,
  SerializableSeries,
} from "@/lib/analytics/types";
export function PersonaActivityChartClient({
  rows,
  series,
  label,
}: {
  rows: SerializableChartRow[];
  series: SerializableSeries;
  label: string;
}) {
  if (!rows.length) return <ChartState>No weekly observations yet.</ChartState>;
  const data = rows.map((row, i) => {
    const value = row.values[series.key];
    const partial = i === rows.length - 1;
    return {
      ...dated(row.periodStart, [
        {
          ...measured(value, value === 1 ? "Chronicle" : "Chronicles"),
          status: partial ? "Partial week" : "Complete week",
        },
      ]),
      label: row.fullLabel + (partial ? " (partial week)" : ""),
      tick: row.shortLabel,
    };
  });
  const complete = data.slice(0, -1).map((r) => r.values[0].value);
  const zero = data.every((row) => row.values[0].value === 0);
  return (
    <Explorer
      title="Weekly activity"
      testId="persona-activity-chart"
      rows={data}
      series={[{ name: series.label, unit: series.unit }]}
      scope={label + " · Monday weeks in Chicago · Current week is partial"}
      summary={
        zero
          ? "No activity in this 10-week window."
          : complete.length > 0 && complete.every((v) => v !== null)
            ? count(complete.reduce((sum, n) => sum + n, 0)) +
              " published Chronicles across " +
              complete.length +
              " full weeks. Current week excluded."
            : undefined
      }
    />
  );
}
