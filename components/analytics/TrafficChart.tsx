"use client";
import type { ReactNode } from "react";
import { Explorer } from "@/components/charts/Explorer";
import { count, dated, type Observation } from "@/components/charts/model";
import { ChartState } from "@/components/charts/Plots";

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
        " verified days"
    : "No verified days in this period.";
}
export function TrafficChart({
  rows,
  scope = "public",
  children,
}: {
  rows: Day[];
  scope?: "public" | "sitewide";
  children?: ReactNode;
}) {
  if (!rows.length)
    return <ChartState>No archived daily values available.</ChartState>;
  const data = archiveRows(rows);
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
        key={[scope, rows[0].day, rows.at(-1)?.day].join("/")}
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
        summary={archiveTotal(data)}
        data={children}
      />
    </>
  );
}
