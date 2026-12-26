import { parseDateish } from "@/lib/datetime";
import { useState } from "react";
import { Card } from "@/components/ui/Card";
import SectionHeader from "@/components/layout/SectionHeader";
import { CollectionHistory } from "@/components/charts/CollectionHistory";
import { Comparison } from "@/components/charts/Comparison";
import { action, ChartState } from "@/components/charts/Plots";
import { TrafficChart } from "@/components/analytics/TrafficChart";
import { PersonaActivityChartClient } from "@/components/analytics/PersonaActivityChartClient";
import { TcdbCardTrafficChartClient } from "@/components/chronicles/TcdbCardTrafficChartClient";
import SquadCommentaryChart from "@/app/unclejimmy/squad/_components/SquadCommentaryChart";
import {
  archive,
  baseball,
  bucks,
  category,
  giannis,
  squad,
  tags,
  trades,
  weeks,
  type Point,
} from "./gallery-data";
import "./chart-gallery.css";

function iso(day: number) {
  return parseDateish(Date.UTC(2026, 0, 1 + day))!
    .toISOString()
    .slice(0, 10);
}
function snapshots(points: Point[]) {
  return points.map((r) => ({
    ranking_at: iso(r.day),
    ranking: r.rank ?? null,
    card_count: r.value!,
  }));
}
function traffic(size: 90 | 366) {
  return archive(size).map((r) => ({
    day: iso(r.day),
    views: r.oversized ?? r.value?.toString() ?? null,
    coverage: r.reason,
  }));
}
const publicDays = traffic(90),
  ownerDays = traffic(366);
const weekly = weeks.map((r) => ({
  periodStart: iso(r.day),
  periodEnd: iso(r.day + 6),
  fullLabel: r.label.split(" (")[0],
  shortLabel: r.label.split(",")[0],
  values: { posts: r.value! },
}));
const daily = trades.map((r, i) => ({
  date: iso(350 + i),
  slot: i + 1,
  sent: r.value!,
  received: r.received!,
  sentTradeCount: r.trades![0],
  receivedTradeCount: r.trades![1],
  isChronicleDate: i === 5,
}));
const sections = ["Collections", "People", "Activity", "Traffic", "States"];
export default function Gallery() {
  const [equal, setEqual] = useState(false);
  return (
    <main className="gallery" id="page-main">
      <header className="intro">
        <div className="kicker">tullyelly.com · Chart gallery</div>
        <h1>From the binder to the box score</h1>
        <p>
          Explore sample data. Tap a point or use the slider and arrow keys to
          read the numbers.
        </p>
        <nav aria-label="Chart families">
          {sections.map((s) => (
            <a key={s} href={"#" + s}>
              {s}
            </a>
          ))}
        </nav>
      </header>
      <section id="Collections">
        <SectionHeader
          eyebrow="01 · CardAttack"
          title="Collection snapshots"
          description="Each dot is a measurement. Switch to rank to see the best positions at the top."
        />
        <div className="cards">
          <Card
            as="article"
            aria-label="Giannis Antetokounmpo"
            className="stack"
          >
            <div className="flex flex-wrap gap-2">
              {["Elapsed time", "Equal spacing"].map((name) => (
                <button
                  type="button"
                  key={name}
                  className={action}
                  aria-pressed={equal === (name === "Equal spacing")}
                  onClick={() => setEqual(name === "Equal spacing")}
                >
                  {name}
                </button>
              ))}
            </div>
            <CollectionHistory
              snapshots={snapshots(giannis)}
              title="Giannis Antetokounmpo"
              testId="gallery-giannis"
              equal={equal}
            />
            <p className="text-sm">
              {equal
                ? "Review only. Each snapshot gets the same space."
                : "197 days to the second snapshot. Just eight to the third."}
            </p>
          </Card>
          <div className="stack">
            <Card as="article" aria-label="Basketball">
              <CollectionHistory
                snapshots={snapshots(category)}
                title="Basketball"
                testId="gallery-category"
              />
            </Card>
            <Card accent="cream-city-cream">
              <div className="kicker">Set Collector</div>🏀 2007–08 Topps · 88
              of 110 · 80%{" "}
              <span
                role="progressbar"
                aria-label="Set completion"
                aria-valuenow={80}
                className="inline-flex h-1.5 w-24 rounded-full bg-[var(--collector-progress-track)]"
              >
                <span
                  className="h-full w-4/5 rounded-full"
                  style={{
                    backgroundColor:
                      "hsl(96 var(--collector-progress-saturation) var(--collector-progress-lightness))",
                  }}
                />
              </span>
            </Card>
          </div>
          <Card as="article" aria-label="Milwaukee Basketball">
            <CollectionHistory
              snapshots={snapshots(bucks)}
              title="Milwaukee · Basketball"
              testId="gallery-bucks"
            />
          </Card>
          <Card as="article" aria-label="Milwaukee Baseball">
            <CollectionHistory
              snapshots={snapshots(baseball)}
              title="Milwaukee · Baseball"
              testId="gallery-baseball"
            />
          </Card>
        </div>
      </section>
      <section id="People">
        <SectionHeader
          eyebrow="02 · CardAttack & Uncle Jimmy"
          title="Names behind the numbers"
        />
        <div className="cards">
          <Card as="article" aria-label="Most tagged Homies">
            <Comparison
              items={tags.map(([name, value, n]) => ({
                id: name,
                name,
                value,
                detail: n + " distinct Chronicles",
              }))}
              title="Most tagged Homies"
              scope="Top ten across all published Chronicles"
              unit="mentions"
              empty="No mentions"
              testId="tags"
            />
          </Card>
          <Card as="article" aria-label="Squad commentary">
            <SquadCommentaryChart
              rows={squad.map(([tag_name, comment_count]) => ({
                tag_name,
                comment_count,
              }))}
            />
          </Card>
        </div>
      </section>
      <section id="Activity">
        <SectionHeader eyebrow="03 · Shaolin" title="Chronicles & trades" />
        <div className="cards">
          <Card as="article" aria-label="CardAttack activity">
            <PersonaActivityChartClient
              rows={weekly}
              label="CardAttack"
              series={{
                key: "posts",
                label: "Chronicles",
                unit: "posts",
                color: "var(--green)",
              }}
            />
          </Card>
          <Card as="article" aria-label="TCDb card traffic">
            <TcdbCardTrafficChartClient rows={daily} />
          </Card>
        </div>
      </section>
      <section id="Traffic">
        <SectionHeader
          eyebrow="04 · Advanced"
          title="Archived traffic"
          description="Gaps mark days we cannot plot. Choose a shorter range to compare equal periods."
        />
        <div className="cards">
          <Card as="article" aria-label="Public views">
            <TrafficChart rows={publicDays} />
          </Card>
          <Card as="article" aria-label="Owner report">
            <p className="kicker">Synthetic owner report</p>
            <TrafficChart rows={ownerDays} scope="sitewide" />
          </Card>
        </div>
      </section>
      <section id="States">
        <SectionHeader
          eyebrow="05 · Data quality"
          title="When there’s no trend"
        />
        <div className="cards">
          <Card>
            <ChartState loading>Loading measurements…</ChartState>
          </Card>
          <Card>
            <CollectionHistory
              snapshots={[]}
              title="Empty history"
              testId="empty"
            />
          </Card>
          <Card>
            <TrafficChart rows={[{ day: "2026-12-25", views: "0" }]} />
          </Card>
          <Card>
            <TrafficChart
              rows={[
                { day: "2026-12-26", views: null },
                { day: "2026-12-27", views: null },
              ]}
            />
          </Card>
          <Card>
            <ChartState>Measurements unavailable. Try again later.</ChartState>
          </Card>
        </div>
      </section>
    </main>
  );
}
