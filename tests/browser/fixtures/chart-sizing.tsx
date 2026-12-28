import Directories from "./directories";
import HomieTagUsageSummary from "@/app/cardattack/homies/_components/HomieTagUsageSummary";
import Gallery from "./chart-gallery";
import * as React from "react";
import CategoryOverview from "@/components/categories/CategoryOverview";
import SnapshotButton from "@/components/categories/SnapshotButton";
import { ActivityProvider } from "@/components/activity/activity-provider";
import { TrafficChart } from "@/components/analytics/TrafficChart";
import { createRoot } from "react-dom/client";
import { Line, LineChart, ResponsiveContainer } from "recharts";
import { TcdbCardTrafficChartClient } from "@/components/chronicles/TcdbCardTrafficChartClient";
import { PersonaActivityChartClient } from "@/components/analytics/PersonaActivityChartClient";
import HomieCardCountSparkline from "@/components/tcdb/HomieCardCountSparkline";
import CategoryHistoryChart from "@/components/categories/CategoryHistoryChart";
import ClanCardCountSparkline from "@/components/tcdb/ClanCardCountSparkline";
import { Comparison } from "@/components/charts/Comparison";
import SquadCommentaryChart from "@/app/unclejimmy/squad/_components/SquadCommentaryChart";
import { tcdbTradePageThemeVars } from "@/lib/tcdb-theme";
import "@/app/globals.css";

const traffic = Array.from({ length: 10 }, (_, i) => ({
  date: `2026-09-${String(i + 1).padStart(2, "0")}`,
  slot: i + 1,
  isChronicleDate: i === 5,
  sent: i * 10,
  received: i * 5,
  sentTradeCount: i,
  receivedTradeCount: i,
}));
const activity = traffic.map((row, i) => ({
  periodStart: row.date,
  periodEnd: row.date,
  shortLabel: `Week ${i + 1}`,
  fullLabel: `Activity week ${i + 1}`,
  values: { posts: i + 1 },
}));
const snapshots = traffic.map((row, i) => ({
  homie_id: 1,
  clan_id: 1,
  sport: "basketball",
  ranking_at: row.date,
  card_count: (i + 1) * 100,
  ranking: 10 - i,
  difference: i,
}));
const tags = traffic.slice(0, 8).map((_, i) => ({
  tag: `homie${i + 1}`,
  name: `Homie ${i + 1}`,
  count: i + 1,
  chronicleCount: i + 1,
  href: `/cardattack/homies/homie${i + 1}`,
}));

function Charts({ empty, compact }: { empty: boolean; compact: boolean }) {
  return (
    <>
      <div className="min-w-0 rounded-2xl border-2 border-[var(--cream)] bg-white p-4 md:p-6">
        <h2>TCDb Card Traffic</h2>
        <TcdbCardTrafficChartClient
          rows={
            empty
              ? traffic.map((row) => ({ ...row, sent: 0, received: 0 }))
              : new URLSearchParams(location.search).has("traffic")
                ? traffic.map((row, i) => ({
                    ...row,
                    date: i < 5 ? `2026-12-${27 + i}` : `2027-01-0${i - 4}`,
                    sent: i === 5 ? 123456 : 0,
                    received: i === 5 ? 98765 : 0,
                    sentTradeCount: i === 5 ? 2 : 0,
                    receivedTradeCount: i === 5 ? 3 : 0,
                  }))
                : traffic
          }
        />
      </div>
      <TrafficChart
        rows={
          empty
            ? []
            : traffic.map((row, i) => ({
                day: row.date,
                views: i === 4 ? null : String(i * 10),
              }))
        }
      />
      <PersonaActivityChartClient
        rows={empty ? [] : activity}
        label="Persona activity"
        series={{
          key: "posts",
          label: "Posts",
          unit: "posts",
          color: "var(--bucks-green)",
        }}
      />
      <HomieCardCountSparkline snapshots={empty ? [] : snapshots} />
      <ClanCardCountSparkline snapshots={empty ? [] : snapshots} />
      <CategoryHistoryChart
        snapshots={
          empty
            ? []
            : snapshots.map((row, index) => ({
                category_id: "1",
                slug: "basketball",
                name: "Basketball",
                snapshot_id: String(index + 1),
                measured_on: row.ranking_at,
                card_count: row.card_count,
                previous_date: null,
                previous_count: null,
                count_change: null,
                ranking: index === 4 ? null : 10 - index,
                previous_ranking: null,
                rank_delta: null,
                trend_rank: null,
                difference: null,
                previous_difference: null,
                diff_delta: null,
                trend_overall: null,
                diff_sign_changed: null,
              }))
        }
      />
      <CategoryHistoryChart
        metric="ranking"
        snapshots={
          empty
            ? []
            : snapshots.map((row, index) => ({
                category_id: "1",
                slug: "basketball",
                name: "Basketball",
                snapshot_id: String(index + 1),
                measured_on: row.ranking_at,
                card_count: row.card_count,
                previous_date: null,
                previous_count: null,
                count_change: null,
                ranking: index === 4 ? null : 10 - index,
                previous_ranking: null,
                rank_delta: null,
                trend_rank: null,
                difference: null,
                previous_difference: null,
                diff_delta: null,
                trend_overall: null,
                diff_sign_changed: null,
              }))
        }
      />
      <Comparison
        testId="homie-tag-usage-chart"
        title="Homie mentions"
        scope="Published Chronicles"
        empty="No homie tags have been used in published Chronicles yet."
        unit="mentions"
        items={(empty ? [] : compact ? tags.slice(0, 3) : tags).map((r) => ({
          id: r.tag,
          name: r.name,
          value: r.count,
        }))}
      />
      <SquadCommentaryChart
        rows={
          empty
            ? []
            : tags.map((tag) => ({
                tag_name: tag.name,
                comment_count: tag.count,
              }))
        }
      />
    </>
  );
}

function Harness() {
  const params = new URLSearchParams(location.search);
  const [visible, setVisible] = React.useState(!params.has("hidden"));
  const [generation, setGeneration] = React.useState(0);
  const [empty, setEmpty] = React.useState(false);
  const [compact, setCompact] = React.useState(false);
  if (params.has("tag-details"))
    return (
      <main className="p-4">
        <HomieTagUsageSummary
          rows={[
            {
              ...tags[0],
              name: "Giannis Antetokounmpo",
              tag: "freak",
              href: "/cardattack/homies/freak",
            },
            ...tags.slice(1),
          ]}
        />
      </main>
    );
  if (params.has("categories")) {
    const category = {
      category_id: "1",
      slug: "basketball",
      name: "Basketball",
      snapshot_id: "2",
      measured_on: "2026-10-20",
      card_count: 12125,
      previous_count: 12000,
      previous_date: "2026-10-01",
      count_change: 125,
      ranking: 1400,
      previous_ranking: 1500,
      rank_delta: 100,
      trend_rank: "up" as const,
      difference: -50,
      previous_difference: -100,
      diff_delta: 50,
      trend_overall: "up" as const,
      diff_sign_changed: false,
    };
    return (
      <ActivityProvider>
        <main
          style={tcdbTradePageThemeVars}
          className="mx-auto w-full max-w-3xl p-4"
        >
          <h1>Categories</h1>
          <SnapshotButton
            categories={[category]}
            defaultDate="2026-10-25"
            category="basketball"
          />
          <CategoryOverview
            categories={[
              category,
              {
                ...category,
                slug: "non-sport",
                name: "Non-sport",
                snapshot_id: null,
                measured_on: null,
                card_count: null,
                previous_count: null,
                previous_date: null,
                count_change: null,
                ranking: null,
                previous_ranking: null,
                rank_delta: null,
                trend_rank: null,
                difference: null,
                previous_difference: null,
                diff_delta: null,
                trend_overall: null,
                diff_sign_changed: null,
              },
            ]}
          />
          <SnapshotButton
            categories={[category]}
            defaultDate="2026-10-25"
            category="basketball"
            snapshot={{
              snapshot_id: "2",
              measured_on: "2026-10-20",
              card_count: 12125,
              ranking: 1400,
              difference: -50,
            }}
          />
        </main>
      </ActivityProvider>
    );
  }
  if (params.has("legacy")) {
    // Real pre-fix container: the test must detect the -1/-1 warning.
    return (
      <div className="h-24 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={snapshots}>
            <Line dataKey="card_count" />
          </LineChart>
        </ResponsiveContainer>
      </div>
    );
  }
  return (
    <>
      <nav className="flex gap-4">
        <button onClick={() => setVisible((value) => !value)}>
          Toggle visibility
        </button>
        <button
          onClick={() => {
            history.pushState({}, "", `/charts/${generation + 1}`);
            setGeneration((value) => value + 1);
          }}
        >
          Navigate
        </button>
        <button onClick={() => setEmpty((value) => !value)}>
          Toggle empty
        </button>
        <button onClick={() => setCompact((value) => !value)}>
          Change tag count
        </button>
      </nav>
      <main
        className="mx-auto w-full max-w-3xl min-w-0"
        style={{
          ...tcdbTradePageThemeVars,
          display: visible ? undefined : "none",
        }}
      >
        <Charts key={generation} empty={empty} compact={compact} />
      </main>
    </>
  );
}

createRoot(document.getElementById("root")!).render(
  location.pathname.startsWith("/cardattack/") ? (
    <Directories />
  ) : document.body.hasAttribute("data-gallery") ? (
    <Gallery />
  ) : (
    <Harness />
  ),
);
