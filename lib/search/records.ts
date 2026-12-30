import { getScrolls } from "@/lib/scrolls";
import { listReviewSummariesFromContent } from "@/lib/review-content";
import type { Post } from "contentlayer/generated";
import { getVolleyballTournamentListSummaries } from "@/lib/volleyball-tournament-db";
import { appearanceTitle, collectCrateAppearances } from "@/lib/music/crates";
import { listBricksSummaries } from "@/lib/bricks-content";
import { listLcsSummaries } from "@/lib/lcs-content";
import { listUspsSummaries } from "@/lib/usps-content";
import { listTcdbTradesFromDb } from "@/lib/tcdb-trade-db";
import { listTcdbTradePartnersFromDb } from "@/lib/tcdb-trade-partners-db";
import "server-only";
import { isNextBuild } from "@/lib/env";
import {
  getSetCollectorDetailHref,
  listSetCollectorSummaryRows,
} from "@/lib/set-collector-content";
import type { SiteSearchDocument } from "./site-search";

const limit = 2000;
const options = { limit: limit + 1, propagateFailure: true };
function record(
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
  return (await listSetCollectorSummaryRows(options)).map((s) => {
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
  return (await listTcdbTradesFromDb(options)).map((t) =>
    record(
      "Trade",
      "TCDb " + t.tradeId,
      "/cardattack/tcdb-trades/" + encodeURIComponent(t.tradeId),
      t.partner + " · " + t.status,
      [t.tradeId, t.partner],
      t.startDate,
    ),
  );
}
async function partners() {
  return (await listTcdbTradePartnersFromDb(options)).map((p) =>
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
async function builds() {
  return (await listBricksSummaries("lego", options)).map((b) =>
    record(
      "LEGO set",
      b.setName,
      "/unclejimmy/bricks/" + encodeURIComponent(b.publicId),
      [b.publicId, b.tag].filter(Boolean).join(" · "),
      [b.publicId],
      b.latestBuildDate,
    ),
  );
}
async function shops() {
  return (await listLcsSummaries(options)).map((s) =>
    record(
      "Card shop",
      s.name,
      "/cardattack/lcs/" + encodeURIComponent(s.slug),
      [s.city, s.state].filter(Boolean).join(", "),
      [],
      s.latestVisitDate,
    ),
  );
}
async function offices() {
  return (await listUspsSummaries(options)).map((s) =>
    record(
      "Post office",
      s.cityName + ", " + s.state,
      "/cardattack/usps/" + encodeURIComponent(s.citySlug),
      "USPS",
      [],
      s.latestVisitDate,
    ),
  );
}
function reviews(
  kind: Parameters<typeof listReviewSummariesFromContent>[0],
  label: string,
  path: string,
) {
  return async (posts: Post[]) =>
    listReviewSummariesFromContent(
      kind,
      posts.filter((p) => p.body?.raw?.includes("review")),
    ).map((r) =>
      record(
        label,
        r.name,
        path + "/" + encodeURIComponent(r.externalId),
        r.visitCount === 1 ? "1 review" : r.visitCount + " reviews",
        [r.externalId.replaceAll("-", " ")],
        r.latestPostDate,
      ),
    );
}
async function events() {
  return (await getVolleyballTournamentListSummaries(options)).map((t) =>
    record(
      "Volleyball",
      t.tournamentName,
      "/unclejimmy/squad/volleyball/" + encodeURIComponent(t.tournamentId),
      t.overallRecord,
      [],
      t.latestTournamentDate,
    ),
  );
}
async function releases() {
  return (await getScrolls({ limit: 500 }))
    .filter((r) => r.release_date)
    .map((r) =>
      record(
        "Release",
        r.name,
        "/mark2/shaolin-scrolls/" + r.id,
        r.semver,
        [String(r.id), r.semver, r.semver.replace(/^v/i, ""), r.label ?? ""],
        r.release_date ?? undefined,
      ),
    );
}
const sources: [string, (posts: Post[]) => Promise<SiteSearchDocument[]>][] = [
  ["/cardattack/tcdb-trades", trades],
  ["/cardattack/tcdb-trade-partners", partners],
  ["/unclejimmy/bricks", builds],
  ["/cardattack/lcs", shops],
  ["/cardattack/usps", offices],
  ["/unclejimmy/squad/volleyball", events],
  [
    "/unclejimmy/table-schema",
    reviews("table-schema", "Restaurant", "/unclejimmy/table-schema"),
  ],
  [
    "/unclejimmy/golden-age",
    reviews("golden-age", "Antique shop", "/unclejimmy/golden-age"),
  ],
  [
    "/unclejimmy/call-a-save-point",
    reviews("save-point", "Game", "/unclejimmy/call-a-save-point"),
  ],
  ["/mark2/shaolin-scrolls", releases],
  ["/cardattack/set-collector", sets],
];

export async function publicRecords(
  visible: Set<string>,
  failed: () => void,
  posts: Post[] = [],
) {
  if (isNextBuild()) return [];
  return (
    await Promise.all(
      sources
        .filter(([path]) => visible.has(path))
        .map(async ([, read]) => {
          try {
            const rows = await read(posts);
            if (rows.length > limit) failed();
            return rows.slice(0, limit);
          } catch {
            failed();
            return [];
          }
        }),
    )
  ).flat();
}

export function musicRecords(
  posts: Parameters<typeof collectCrateAppearances>[0],
  names: ReadonlyMap<string, { displayName: string }>,
) {
  return collectCrateAppearances(posts).map((row) => {
    const artist = row.artistTag
      ? (names.get(row.artistTag)?.displayName ?? row.artistTag)
      : "";
    const title = appearanceTitle(
      row,
      row.artistTag ? { [row.artistTag]: artist } : {},
    );
    const details = [artist, row.album, row.chronicleTitle].filter(
      (t) => t && t !== title,
    );
    return record(
      row.type === "playlist"
        ? "Playlist"
        : row.song
          ? "Song"
          : row.album
            ? "Album"
            : "Video",
      title,
      row.chronicleUrl,
      details.join(" · "),
      [artist, row.title ?? "", row.album ?? ""].filter(Boolean),
      row.chronicleDate,
    );
  });
}
