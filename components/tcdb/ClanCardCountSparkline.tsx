"use client";

import type { ClanTcdbSnapshotRow } from "@/lib/data/tcdb-clans";

import { CollectionHistory } from "@/components/charts/CollectionHistory";
export default function ClanCardCountSparkline({
  snapshots,
  title,
}: {
  snapshots: ClanTcdbSnapshotRow[];
  title?: string;
}) {
  return (
    <CollectionHistory
      title={title ?? (snapshots[0]?.sport ?? "Clan") + " · Card history"}
      testId="clan-card-count-sparkline"
      snapshots={snapshots}
    />
  );
}
