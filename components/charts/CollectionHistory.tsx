"use client";
import { useState } from "react";
import { Explorer } from "./Explorer";
import { action, ChartState } from "./Plots";
import { count, dated, measured } from "./model";

type Snapshot = {
  ranking_at: string;
  card_count: number;
  ranking: number | null;
};
export function CollectionHistory({
  snapshots,
  title,
  testId,
  fixed,
  equal = false,
}: {
  snapshots: Snapshot[];
  title: string;
  testId: string;
  fixed?: "card_count" | "ranking";
  equal?: boolean;
}) {
  const [showRank, setRank] = useState(false);
  const [days, setDays] = useState(0);
  const rank = fixed ? fixed === "ranking" : showRank;
  const hasRank = snapshots.some((r) => r.ranking !== null);
  if (!snapshots.length)
    return <ChartState>No measurements to chart yet.</ChartState>;
  if (rank && !hasRank)
    return <ChartState>No TCDb rankings recorded yet.</ChartState>;
  const all = snapshots.map((r) => {
    const value = rank ? r.ranking : r.card_count;
    const reading = rank
      ? {
          value,
          text: value === null ? "Rank unrecorded" : "#" + count(value),
          status: value === null ? "Unrecorded" : undefined,
        }
      : measured(value, "cards");
    return dated(r.ranking_at, [reading]);
  });
  const recentRows = all.filter(
    (r) => r.x >= all[all.length - 1].x - 89 * 86400000,
  );
  const supportsRange =
    recentRows.length >= 2 && recentRows.length < all.length;
  const rows = days && supportsRange ? recentRows : all;
  const last = rows[rows.length - 1],
    previous = rows[rows.length - 2];
  const current = last.values[0].value;
  function change(prior: number | null) {
    if (current === null || prior === null) return null;
    const delta = rank ? prior - current : current - prior;
    if (!delta) return "No net change";
    return rank
      ? (delta > 0 ? "Up " : "Down ") +
          count(Math.abs(delta)) +
          (Math.abs(delta) === 1 ? " place" : " places")
      : (delta > 0 ? "+" : "") + count(delta) + " cards";
  }
  const recent = previous && change(previous.values[0].value);
  const overall = rows.length > 2 && change(rows[0].values[0].value);
  return (
    <Explorer
      compact
      title={title}
      testId={testId}
      rows={equal ? rows.map((r, x) => ({ ...r, x })) : rows}
      series={[
        { name: rank ? "TCDb rank" : "Cards", unit: rank ? "rank" : "cards" },
      ]}
      scope={
        rows.length === 1
          ? "One snapshot"
          : rows.length +
            " snapshots" +
            (rank
              ? " · #1 is best. Gaps mean unrecorded rank."
              : " · Cards owned")
      }
      scale={rank ? "rank" : "extent"}
      dataHref={fixed && !days ? "#category-history" : undefined}
      reset={
        showRank || days
          ? () => {
              setRank(false);
              setDays(0);
            }
          : undefined
      }
      controls={
        <>
          {supportsRange && (
            <select
              className={action}
              aria-label="Snapshot range"
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
            >
              <option value={0}>All snapshots</option>
              <option value={90}>Last 90 days</option>
            </select>
          )}
          {!fixed && hasRank && (
            <div className="flex flex-wrap gap-2">
              {["Cards", "Rank"].map((name) => (
                <button
                  type="button"
                  key={name}
                  className={action}
                  aria-pressed={rank === (name === "Rank")}
                  onClick={() => setRank(name === "Rank")}
                >
                  {name}
                </button>
              ))}
            </div>
          )}
        </>
      }
      summary={
        previous && (
          <>
            <div className="text-[var(--green)]">
              Latest · {last.label}
              <span className="block text-2xl font-bold tracking-tight">
                {last.values[0].text}
              </span>
            </div>
            {recent && (
              <span>
                {recent} since {previous.label}
              </span>
            )}
            {overall && overall !== recent && (
              <div>{overall} over this period</div>
            )}
          </>
        )
      }
    />
  );
}
