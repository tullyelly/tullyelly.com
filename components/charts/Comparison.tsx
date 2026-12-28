"use client";
import { Explorer } from "./Explorer";
import { ChartState } from "./Plots";
import { measured, type Observation } from "./model";
type Item = {
  id: string;
  name: string;
  value: number | null;
  detail?: string;
  selectedLink?: Observation["selectedLink"];
};
export function Comparison({
  items,
  title,
  scope,
  unit,
  testId,
  overview,
  empty,
}: {
  items: Item[];
  title: string;
  scope: string;
  unit: string;
  testId: string;
  overview?: boolean;
  empty: string;
}) {
  if (!items.length) return <ChartState>{empty}</ChartState>;
  const rows = items.map(({ id, name, value, detail, selectedLink }, x) => {
    const reading = measured(value, value === 1 ? unit.slice(0, -1) : unit);
    if (detail) reading.text += " · " + detail;
    return { id, x, label: name, selectedLink, tick: name, values: [reading] };
  });
  return (
    <Explorer
      overview={overview}
      showSelectionDetails={items.some((item) => item.detail)}
      bars
      rows={rows}
      title={title}
      scope={scope}
      testId={testId}
      series={[{ name: title, unit }]}
    />
  );
}
