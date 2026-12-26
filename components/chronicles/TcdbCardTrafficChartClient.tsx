"use client";
import { useEffect, useState } from "react";
import { Explorer } from "@/components/charts/Explorer";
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
}: {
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
  const source = rows.map((r) => ({
    ...dated(r.date, [
      traffic("Sent", r.sent, r.sentTradeCount),
      traffic("Received", r.received, r.receivedTradeCount),
    ]),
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
      title="Daily card totals"
      testId="tcdb-card-traffic-chart"
      rows={source}
      reference={reference}
      height={height}
      series={[
        { name: "Sent", unit: "cards" },
        { name: "Received", unit: "cards", secondary: true },
      ]}
      scope={
        "Ten days · Dashed vertical line marks the Chronicle on " + reference
      }
      controls={
        <div aria-label="Chart legend" className="flex flex-wrap gap-4">
          <span className="border-t-2 border-[var(--green)]">Sent</span>
          <span className="border-t-2 border-dashed border-[var(--blue)]">
            Received
          </span>
        </div>
      }
      summary={
        sent + received === 0
          ? "No TCDb card traffic in this 10-day window."
          : sent + " cards sent · " + received + " cards received"
      }
    />
  );
}
