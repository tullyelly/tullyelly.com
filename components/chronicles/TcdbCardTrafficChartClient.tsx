"use client";
import { saveVisit, useVisit } from "@/components/nav/visit";
import { useEffect, useId, useState } from "react";
import { Explorer } from "@/components/charts/Explorer";
import { action } from "@/components/charts/Plots";
import { dated } from "@/components/charts/model";
import { parseDateish } from "@/lib/datetime";
import type { TcdbCardTrafficDay } from "@/lib/tcdb-card-traffic";
const longDate = new Intl.DateTimeFormat("en-US", {
  dateStyle: "long",
  timeZone: "UTC",
});
function traffic(name: string, value: number, trades: number) {
  return {
    value,
    text: `${name}: ${value} card${value === 1 ? "" : "s"} across ${trades} trade${trades === 1 ? "" : "s"}`,
  };
}
export function TcdbCardTrafficChartClient({
  rows,
  instance,
}: {
  instance?: string;
  rows: TcdbCardTrafficDay[];
}) {
  const [height, setHeight] = useState(250);
  useEffect(() => {
    const media = window.matchMedia("(min-width: 768px)");
    const update = () => setHeight(media.matches ? 320 : 250);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  const uid = useId();
  const visitKey = "traffic:" + (instance ?? uid);
  const saved = useVisit(visitKey + ":series");
  const view = saved === "Sent" || saved === "Received" ? saved : "Both";
  const setView = (next: string) => saveVisit(visitKey + ":series", next);
  const visible = (name: string) => view === "Both" || view === name;
  const series = [
    { name: "Sent", unit: "cards" },
    { name: "Received", unit: "cards", secondary: true },
  ];
  const source = rows.map((r) => ({
    ...dated(
      r.date,
      [
        traffic("Sent", r.sent, r.sentTradeCount),
        traffic("Received", r.received, r.receivedTradeCount),
      ].filter((_, i) => visible(series[i].name)),
    ),
    label:
      longDate.format(parseDateish(r.date)!) +
      (r.isChronicleDate ? " (Chronicle)" : ""),
  }));
  const reference = rows.find((r) => r.isChronicleDate)?.date;
  const sent = rows.reduce((n, r) => n + r.sent, 0),
    received = rows.reduce((n, r) => n + r.received, 0);
  return (
    <Explorer
      key={reference}
      visitKey={visitKey}
      title="Daily card totals"
      testId="tcdb-card-traffic-chart"
      rows={source}
      reference={reference}
      height={height}
      series={series.filter((s) => visible(s.name))}
      reset={view !== "Both" ? () => setView("Both") : undefined}
      scope={
        "Ten days · Dashed vertical line marks the Chronicle on " + reference
      }
      controls={
        <div aria-label="Chart legend" className="flex flex-wrap gap-4">
          {["Both", "Sent", "Received"].map((v) => (
            <button
              type="button"
              key={v}
              className={action}
              aria-pressed={view === v}
              onClick={() => setView(v)}
            >
              {v}
            </button>
          ))}
          <div className="flex w-full flex-wrap gap-4">
            {visible("Sent") && <span>━━ Sent cards</span>}
            {visible("Received") && (
              <span className="text-[var(--blue-contrast)]">
                ┄┄ Received cards
              </span>
            )}
          </div>
        </div>
      }
      summary={
        sent + received === 0
          ? "No TCDb card traffic in this 10-day window."
          : [
              visible("Sent") && sent + " cards sent",
              visible("Received") && received + " cards received",
            ]
              .filter(Boolean)
              .join(" · ")
      }
    />
  );
}
