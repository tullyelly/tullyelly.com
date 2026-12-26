"use client";
import { CollectionHistory } from "@/components/charts/CollectionHistory";
import type { RecordedCategorySnapshot } from "@/lib/card-categories";
export default function CategoryHistoryChart({
  snapshots,
  metric = "card_count",
}: {
  snapshots: RecordedCategorySnapshot[];
  metric?: "card_count" | "ranking";
}) {
  const rank = metric === "ranking";
  return (
    <CollectionHistory
      snapshots={snapshots.map((r) => ({ ...r, ranking_at: r.measured_on }))}
      title={
        (snapshots[0]?.name ?? "Category") + (rank ? " · Rank" : " · Cards")
      }
      testId={rank ? "category-ranking-chart" : "category-card-count-chart"}
      fixed={metric}
    />
  );
}
