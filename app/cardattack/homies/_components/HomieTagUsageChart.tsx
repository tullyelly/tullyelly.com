"use client";
import Link from "next/link";
import type { Route } from "next";
import { Comparison } from "@/components/charts/Comparison";
export type HomieTagUsageDatum = {
  tag: string;
  name: string;
  count: number;
  chronicleCount: number;
  href: string;
};
export default function HomieTagUsageChart({
  overview,
  rows,
}: {
  overview?: boolean;
  rows: HomieTagUsageDatum[];
}) {
  return (
    <Comparison
      overview={overview}
      items={rows.map((r) => ({
        id: r.tag,
        name: r.name,
        value: r.count,
        selectedLink: (
          <Link
            href={r.href as Route}
            className="link-blue text-sm font-normal"
          >
            #{r.tag}
          </Link>
        ),
        detail: `${r.chronicleCount} distinct Chronicle${r.chronicleCount === 1 ? "" : "s"}`,
      }))}
      unit="mentions"
      title={overview ? "Chronicle mentions" : "Homie mentions"}
      scope="Top ten across all published Chronicles, independent of directory filters."
      testId="homie-tag-usage-chart"
      empty="No homie tags have been used in published Chronicles yet."
    />
  );
}
