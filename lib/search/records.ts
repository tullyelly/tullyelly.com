import { listTcdbTradesFromDb } from "@/lib/tcdb-trade-db";
import { listTcdbTradePartnersFromDb } from "@/lib/tcdb-trade-partners-db";
import "server-only";
import { isNextBuild } from "@/lib/env";
import {
  getSetCollectorDetailHref,
  listSetCollectorSummaryRows,
} from "@/lib/set-collector-content";
import type { SiteSearchDocument } from "./site-search";

export function record(
  category: string,
  title: string,
  href: string,
  description: string,
  keywords: string[] = [],
  date?: string,
): SiteSearchDocument {
  return { type: "record", category, title, href, description, keywords, date };
}

async function sets() {
  return (await listSetCollectorSummaryRows()).map((s) => {
    const title = s.setName.startsWith(String(s.releaseYear))
      ? s.setName
      : s.releaseYear + " " + s.setName;
    return record(
      "Card set",
      title,
      getSetCollectorDetailHref(s.setSlug),
      s.cardsOwned == null
        ? "Progress unknown"
        : s.cardsOwned + " of " + s.totalCards + " cards",
      [
        s.setSlug,
        s.setName,
        s.manufacturer,
        title.replace(/(\d{4})[-–]\d{2}\b/, "$1"),
      ],
    );
  });
}

async function trades() {
  return (await listTcdbTradesFromDb()).map((t) =>
    record(
      "Trade",
      "TCDb " + t.tradeId,
      "/cardattack/tcdb-trades/" + encodeURIComponent(t.tradeId),
      t.partner + " · " + t.status,
      [t.tradeId],
      t.startDate,
    ),
  );
}
async function partners() {
  return (await listTcdbTradePartnersFromDb()).map((p) =>
    record(
      "Trade partner",
      p.tcdbUsername,
      "/cardattack/tcdb-trade-partners/" + p.id,
      p.tradeCount + " trades",
      [],
      p.latestTradeDate,
    ),
  );
}
const sources: [string, () => Promise<SiteSearchDocument[]>][] = [
  ["/cardattack/tcdb-trades", trades],
  ["/cardattack/tcdb-trade-partners", partners],
  ["/cardattack/set-collector", sets],
];

export async function publicRecords(visible: Set<string>, failed: () => void) {
  if (isNextBuild()) return [];
  return (
    await Promise.all(
      sources
        .filter(([path]) => visible.has(path))
        .map(async ([, read]) => {
          try {
            return await read();
          } catch {
            failed();
            return [];
          }
        }),
    )
  ).flat();
}
