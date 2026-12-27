"use client";
import { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  XAxis,
  YAxis,
} from "recharts";
import { count, nearest, ticks, type Observation, type Series } from "./model";

const green = "var(--bucks-green)",
  blue = "var(--blue)";
export const color = (series: Series) => (series.secondary ? blue : green);
export const action =
  "inline-flex min-h-11 items-center justify-center rounded-lg bg-[color-mix(in_srgb,var(--cream)_50%,white)] px-3 py-2 text-sm font-semibold text-[var(--green)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--blue)] aria-pressed:bg-[var(--green)] aria-pressed:text-white";
export function ChartState({
  children,
  loading = false,
}: {
  children: React.ReactNode;
  loading?: boolean;
}) {
  return (
    <div
      role="status"
      aria-busy={loading}
      className={
        loading
          ? "h-64 animate-pulse motion-reduce:animate-none"
          : "rounded-lg border border-dashed p-3 text-sm"
      }
    >
      {children}
    </div>
  );
}
export type PlotProps = {
  rows: Observation[];
  selected: Observation;
  select: (id: string) => void;
  testId?: string;
};
export function HistoryPlot({
  rows,
  selected,
  select,
  series,
  scale = "zero",
  reference,
  compact,
  height = 300,
  testId,
}: PlotProps & {
  series: Series[];
  scale?: "zero" | "rank" | "extent";
  reference?: string;
  compact?: boolean;
  height?: number;
}) {
  const [capacity, setCapacity] = useState(3);
  const numbers = rows.flatMap((r) =>
    r.values.flatMap((v) => (v.value === null ? [] : [v.value])),
  );
  if (!numbers.length)
    return <ChartState>No recorded values to plot.</ChartState>;
  if (rows.length === 1) return null;
  const rank = scale === "rank";
  const max = Math.max(...numbers);
  const yWidth = compact
    ? 0
    : Math.max(40, Math.min(90, count(max).length * 8 + 18));
  const right = compact ? 9 : 28,
    left = compact ? 9 : yWidth;
  const label = new Map(rows.map((r) => [r.x, r.tick]));
  const marker = rows.find((r) => r.id === reference);
  const plot = (
    <LineChart
      data={rows}
      responsive={compact}
      style={compact ? { width: "100%", height: "100%" } : undefined}
      accessibilityLayer={false}
      margin={{ left: compact ? 9 : 0, top: 10, bottom: 9, right }}
    >
      {!compact && <CartesianGrid vertical={false} stroke="var(--cream)" />}
      <XAxis
        hide={compact}
        type="number"
        dataKey="x"
        domain={["dataMin", "dataMax"]}
        ticks={ticks(rows, capacity)}
        tickFormatter={(x) => label.get(x) ?? ""}
        minTickGap={10}
        interval="preserveStartEnd"
        tickLine={false}
        axisLine={false}
        tick={{ fontSize: 12, fill: green }}
      />
      <YAxis
        width={yWidth}
        reversed={rank}
        allowDecimals={false}
        hide={compact}
        domain={
          rank
            ? [1, Math.max(2, max)]
            : scale === "extent"
              ? ["auto", "auto"]
              : [0, "auto"]
        }
        tickFormatter={(n) =>
          rank ? "#" + count(n) : n >= 10000000 ? n.toExponential(1) : count(n)
        }
        tickLine={false}
        axisLine={false}
        tick={{ fontSize: 12, fill: green }}
      />
      {marker && (
        <ReferenceLine x={marker.x} stroke={green} strokeDasharray="4 4" />
      )}
      {!compact && (
        <ReferenceLine x={selected.x} stroke={blue} strokeOpacity={0.55} />
      )}
      {series.map((s, i) => (
        <Line
          key={s.name}
          name={s.name}
          unit={s.unit}
          dataKey={`values[${i}].value`}
          stroke={color(s)}
          strokeWidth={rows.length > 60 ? 2 : 2.75}
          strokeDasharray={s.secondary ? "6 4" : undefined}
          dot={{
            r: rows.length > 100 ? 1 : rows.length > 40 ? 2 : 4,
            fill: "white",
            strokeWidth: 2,
          }}
          connectNulls={false}
          isAnimationActive={false}
        />
      ))}
      {series.map((s, i) => {
        const v = selected.values[i].value;
        return v === null ? null : (
          <ReferenceDot
            key={s.name}
            x={selected.x}
            y={v}
            r={s.secondary ? 5 : 7}
            fill={color(s)}
            stroke="white"
            strokeWidth={2}
            zIndex={1000}
          />
        );
      })}
    </LineChart>
  );
  return (
    <div
      data-testid={testId}
      aria-hidden="true"
      data-chart-plot=""
      className={
        compact
          ? "h-24 w-full min-w-0 cursor-crosshair"
          : "w-full min-w-0 cursor-crosshair"
      }
      style={compact ? undefined : { height }}
      onClick={(e) => {
        const box = e.currentTarget.getBoundingClientRect();
        select(
          nearest(
            rows,
            (e.clientX - box.left - left) / (box.width - left - right),
          ).id,
        );
      }}
    >
      {compact ? (
        plot
      ) : (
        <ResponsiveContainer
          width="100%"
          minWidth={0}
          height={height}
          onResize={(width) =>
            setCapacity(
              Math.max(
                2,
                Math.min(10, 1 + Math.floor((width - left - right) / 75)),
              ),
            )
          }
        >
          {plot}
        </ResponsiveContainer>
      )}
    </div>
  );
}
export function ComparisonPlot({
  rows,
  selected,
  select,
  testId,
  preview,
}: PlotProps & { preview?: boolean }) {
  const max = Math.max(1, ...rows.map((r) => r.values[0].value ?? 0));
  const split = preview && rows.length > 5;
  const selectedBeyondPreview = rows.indexOf(selected) >= 5;
  return (
    <div
      data-testid={testId}
      data-chart-plot=""
      style={
        split
          ? ({
              "--comparison-rows": Math.ceil(rows.length / 2),
            } as React.CSSProperties)
          : undefined
      }
      className={
        split
          ? "grid min-w-0 grid-cols-1 gap-x-4 @2xl:grid-cols-2 @2xl:grid-flow-col @2xl:grid-rows-[repeat(var(--comparison-rows),auto)]"
          : "grid min-w-0 grid-cols-1 gap-1"
      }
    >
      {rows.map((row, i) => {
        const active = selected.id === row.id;
        const reading = row.values[0];
        return (
          <div
            key={row.id}
            className={`relative ${split && !active && i >= (selectedBeyondPreview ? 4 : 5) ? "hidden @2xl:grid" : "grid"} min-h-11 min-w-0 grid-cols-[minmax(0,1fr)_auto] gap-x-3 rounded-lg ${preview ? "px-2 py-1" : "p-2"} text-sm font-semibold text-[var(--green)] ${active ? "bg-[var(--cream)]" : ""}`}
          >
            <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 wrap-anywhere">
              <button
                type="button"
                aria-pressed={active}
                onClick={() => select(row.id)}
                className="min-w-0 text-left after:absolute after:inset-0 after:z-10 after:rounded-lg focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-[var(--blue)]"
              >
                <span>{row.label}</span>
                <span className="sr-only"> {reading.text}</span>
              </button>
              {active && row.selectedLink && (
                <span className="relative z-20 min-w-0">
                  {row.selectedLink}
                </span>
              )}
            </div>
            <strong aria-hidden="true">
              {reading.value === null ? reading.text : count(reading.value)}
            </strong>
            <span
              aria-hidden="true"
              className="col-span-2 block h-[10px] min-w-0"
            >
              <ResponsiveContainer width="100%" height={10}>
                <BarChart
                  accessibilityLayer={false}
                  layout="vertical"
                  data={[reading]}
                  margin={{ left: 0, right: 0, top: 0, bottom: 0 }}
                >
                  <XAxis hide type="number" domain={[0, max]} />
                  <YAxis hide type="category" />
                  <Bar
                    dataKey="value"
                    fill={active ? blue : green}
                    radius={4}
                    isAnimationActive={false}
                  />
                </BarChart>
              </ResponsiveContainer>
            </span>
          </div>
        );
      })}
    </div>
  );
}
