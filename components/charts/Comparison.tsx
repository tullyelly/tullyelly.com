"use client";
import { Explorer } from "./Explorer";
import { ChartState } from "./Plots";
import { measured } from "./model";
type Item = { id: string; name: string; value: number; detail?: string };
export function Comparison({
  items,
  title,
  scope,
  unit,
  testId,
  empty,
  dataHref,
}: {
  items: Item[];
  title: string;
  scope: string;
  unit: string;
  testId: string;
  empty: string;
  dataHref?: string;
}) {
  if (!items.length) return <ChartState>{empty}</ChartState>;
  const rows = items.map(({ id, name, value, detail }, x) => {
    const reading = measured(value, value === 1 ? unit.slice(0, -1) : unit);
    if (detail) reading.text += " · " + detail;
    return { id, x, label: name, tick: name, values: [reading] };
  });
  return (
    <Explorer
      bars
      rows={rows}
      title={title}
      scope={scope}
      testId={testId}
      dataHref={dataHref}
      series={[{ name: title, unit }]}
    />
  );
}
