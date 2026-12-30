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

const sources: [string, () => Promise<SiteSearchDocument[]>][] = [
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
