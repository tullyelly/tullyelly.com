"use client";
import { useState, type ReactNode } from "react";
import { Explorer } from "@/components/charts/Explorer";
import { count, dated, type Observation } from "@/components/charts/model";
import { action, ChartState } from "@/components/charts/Plots";

type Day = { day: string; views: string | null; coverage?: string };
export function archiveRows(rows: Day[]) {
  return rows.map(({ day, views, coverage }) => {
    if (views === null || !/^\d+$/.test(views)) {
      const text = coverage ?? (views === null ? "Unverified" : "Unavailable");
      return dated(day, [{ text, status: text, value: null }]);
    }
    const n = BigInt(views);
    const safe = n <= BigInt(Number.MAX_SAFE_INTEGER);
    return dated(day, [
      {
        value: safe ? Number(n) : null,
        raw: views,
        text: count(n) + " views" + (safe ? "" : " (exceeds chart precision)"),
        status: safe ? (coverage ?? "Verified") : "Exceeds chart precision",
      },
    ]);
  });
}
export function archiveTotal(rows: Observation[]) {
  const known = rows.flatMap((r) =>
    r.values[0].raw === undefined ? [] : [BigInt(r.values[0].raw)],
  );
  return known.length
    ? count(known.reduce((sum, n) => sum + n, BigInt(0))) +
        " views across " +
        known.length +
        " of " +
        rows.length +
        " days verified"
    : "No verified days in this period.";
}
type Props = {
  rows: Day[];
  scope?: "public" | "sitewide";
  children?: ReactNode;
};
export function TrafficChart(props: Props) {
  const { scope, rows } = props;
  if (!rows.length)
    return <ChartState>No archived daily values available.</ChartState>;
  return (
    <ArchiveWindow
      key={[scope, rows[0].day, rows.at(-1)?.day].join("/")}
      {...props}
    />
  );
}

export function previousPeriod(rows: Observation[], days: number) {
  if (days < 1 || days * 2 > rows.length) return [];
  const both = rows.slice(-2 * days);
  return both.every((r, i) => !i || r.x - both[i - 1].x === 86400000)
    ? both.slice(0, days)
    : [];
}

function ArchiveWindow({ rows: source, scope = "public", children }: Props) {
  const [days, setDays] = useState(source.length);
  const [compare, setCompare] = useState(false);
  const rows = source.slice(-days);
  const all = archiveRows(source);
  const data = all.slice(-days);
  const previous = previousPeriod(all, days);
  const filtered = days !== source.length;
  const oversized = data.some(
    (r) => r.values[0].raw !== undefined && r.values[0].value === null,
  );
  const label =
    "Daily archived " +
    (scope === "sitewide" ? "whole-site" : "public") +
    " page views";
  return (
    <>
      {oversized && (
        <p role="status">
          Some verified counts exceed chart precision and are omitted from the
          line. See Daily values for their exact counts.
        </p>
      )}
      <Explorer
        title={label}
        scope={
          rows[0].day +
          " to " +
          rows.at(-1)?.day +
          " UTC · Gaps represent unverified days" +
          (oversized ? " or counts exceeding chart precision" : "")
        }
        testId="archive-traffic-chart"
        series={[{ name: "Archived views", unit: "views" }]}
        rows={data}
        controls={
          source.length > 7 && (
            <div className="flex flex-wrap gap-2">
              <select
                className={action}
                aria-label="Date range"
                value={days}
                onChange={(e) => {
                  setDays(Number(e.target.value));
                  setCompare(false);
                }}
              >
                <option value={source.length}>All {source.length} days</option>
                {[90, 30, 7]
                  .filter((n) => n < source.length)
                  .map((n) => (
                    <option key={n} value={n}>
                      Last {n} days
                    </option>
                  ))}
              </select>
              {previous.length > 0 && (
                <button
                  type="button"
                  className={action}
                  aria-pressed={compare}
                  onClick={() => setCompare(!compare)}
                >
                  Compare previous
                </button>
              )}
            </div>
          )
        }
        reset={
          filtered
            ? () => {
                setDays(source.length);
                setCompare(false);
              }
            : undefined
        }
        summary={
          <>
            {archiveTotal(data)}
            {compare && previous.length > 0 && (
              <div>
                Previous · {previous[0].id} to {previous.at(-1)?.id} UTC ·{" "}
                {archiveTotal(previous)}
              </div>
            )}
          </>
        }
        data={filtered ? undefined : children}
      />
    </>
  );
}
