import { getTagAliasSnapshot } from "@/lib/tag-aliases-server";
import { canonicalTagSlug } from "@/lib/tag-aliases";
import { listChroniclePersonTagCounts } from "@/lib/chronicle-person-tags";
import { unstable_cache } from "next/cache";
import ClanDirectoryPage from "./ClanDirectoryPage";
import {
  getTcdbClanCollectionScoreboard,
  listTcdbClanRankings,
} from "@/lib/data/tcdb-clans";
import { isTrend } from "@/lib/data/tcdb";
import {
  PAGE_SIZE_OPTIONS,
  coercePage,
  coercePageSize,
} from "@/lib/pagination";
export type ClanSearchParams = {
  page?: string;
  pageSize?: string;
  q?: string;
  sport?: string;
  trend?: string;
  sort?: string;
};

const readClanRankings = (
  page: number,
  pageSize: number,
  q?: string,
  sport?: string,
  trend?: "up" | "down" | "flat",
  sort?: "name" | "rank",
) =>
  unstable_cache(
    () =>
      listTcdbClanRankings({
        page,
        pageSize,
        q,
        sport,
        trend,
        ...(sort ? { sort } : {}),
      }),
    [
      "clan-ranking-data",
      `p:${page}`,
      `ps:${pageSize}`,
      `q:${q ?? ""}`,
      `s:${sport ?? ""}`,
      `t:${trend ?? ""}`,
      `sort:${sort ?? "cards"}`,
    ],
    { revalidate: 300, tags: ["tcdb-ranking-data", "clan-ranking-data"] },
  )();

const readClanCollectionScoreboard = unstable_cache(
  getTcdbClanCollectionScoreboard,
  ["clan-collection-scoreboard-v4"],
  { revalidate: 300, tags: ["tcdb-ranking-data", "clan-ranking-data"] },
);

export async function renderTcdbClanRankingsPage(
  searchParams: Promise<ClanSearchParams | undefined>,
) {
  const raw = (await searchParams) ?? {};
  const pageSize = coercePageSize(raw.pageSize, PAGE_SIZE_OPTIONS[0]);
  const page = coercePage(raw.page, 1);
  const sport = raw.sport?.trim().toLowerCase() || undefined;
  const trend = isTrend(raw.trend) ? raw.trend : undefined;

  const sort =
    raw.sort === "name" || raw.sort === "rank" ? raw.sort : undefined;
  const [initialData, scoreboard, aliases] = await Promise.all([
    readClanRankings(page, pageSize, raw.q, sport, trend, sort),
    readClanCollectionScoreboard(),
    getTagAliasSnapshot(),
  ]);

  const data =
    page > initialData.meta.totalPages && initialData.meta.total > 0
      ? await readClanRankings(
          initialData.meta.totalPages,
          pageSize,
          raw.q,
          sport,
          trend,
          sort,
        )
      : initialData;

  const { measurements, ...stats } = scoreboard;
  const byTag = new Map<string, typeof measurements>();
  for (const row of measurements) {
    const tag = canonicalTagSlug(row.slug, aliases);
    const group = byTag.get(tag) ?? [];
    group.push(row);
    byTag.set(tag, group);
  }
  const mentions = listChroniclePersonTagCounts(
    [...byTag.keys()],
    10,
    aliases,
    true,
  ).map((usage) => ({
    ...usage,
    rankings: byTag.get(usage.tag)!,
  }));
  return <ClanDirectoryPage scoreboard={{ ...stats, mentions }} data={data} />;
}
