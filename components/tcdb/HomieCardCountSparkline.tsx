"use client";

import type { HomieTcdbSnapshotRow } from "@/lib/data/tcdb";

import { CollectionHistory } from "@/components/charts/CollectionHistory";
export default function HomieCardCountSparkline({
  snapshots,
  title,
}: {
  snapshots: HomieTcdbSnapshotRow[];
  title?: string;
}) {
  return (
    <CollectionHistory
      title={title ?? "Card history"}
      testId="homie-card-count-sparkline"
      snapshots={snapshots}
    />
  );
}
