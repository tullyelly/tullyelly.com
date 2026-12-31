import { SectionLinks } from "@/components/layout/PageSections";
import {
  safeDirectoryReturn,
  withDirectoryReturn,
} from "@/lib/directory-state";
import CollectionRelationships from "@/components/identity/CollectionRelationships";
import {
  getTagAliasSnapshot,
  resolveCanonicalTagSlug,
} from "@/lib/tag-aliases-server";
import { normalizeTagSlug } from "@/lib/tags";
import { notFound, redirect } from "next/navigation";

import HomieCardCountSparkline from "@/components/tcdb/HomieCardCountSparkline";
import TcdbCardHistorySummary from "@/components/tcdb/TcdbCardHistorySummary";
import TradePartnerRelations from "@/components/tcdb/TradePartnerRelations";
import RankingDetailPage, {
  formatRankingDate,
  formatRankingNumber,
  formatRankingSigned,
  rankingTrendField,
} from "@/components/tcdb/RankingDetailPage";
import ProfileChronicles from "@/components/identity/ProfileChronicles";
import { getIdentityTaggedPosts } from "@/lib/identity-chronicles";
import {
  getHomieTcdbRankingByRouteKey,
  listHomieTcdbSnapshotHistory,
} from "@/lib/data/tcdb";
import { listChronicleTagDisplayNames } from "@/lib/chronicle-person-tags";
import { getStoredTagMetadataForHrefKind } from "@/lib/tags-server";
import { getHomieTcdbRankingHref } from "@/lib/tcdb-homie-routes";
import { makeDetailGenerateMetadata } from "@/lib/seo/factories";
import { listTradePartnersForHomieFromDb } from "@/lib/tcdb-trade-partners-db";
import { listIdentityAncestorGroups } from "@/lib/identity-server";
import RelatedIdentities from "@/components/identity/RelatedIdentities";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

export const generateMetadata = makeDetailGenerateMetadata({
  pathBase: "/cardattack/homies",
  paramKey: "tagSlugOrId",
  fetcher: async (tagSlugOrId: string) =>
    await getHomieTcdbRankingByRouteKey(tagSlugOrId),
  resolve: (ranking) => {
    const title = `${ranking.name}; Jersey ${ranking.homie_id}`;
    const description = `TCDB ranking for ${ranking.name}; rank ${ranking.ranking} with ${ranking.card_count} cards as of ${ranking.ranking_at}.`;
    return {
      title,
      description,
      canonicalPath: getHomieTcdbRankingHref(ranking),
      index: true,
    };
  },
});

type PageProps = {
  params: Promise<{ tagSlugOrId: string }>;
  searchParams?: Promise<{ returnTo?: string }>;
};

export default async function Page({ params, searchParams }: PageProps) {
  const { tagSlugOrId } = await params;
  const ranking = await getHomieTcdbRankingByRouteKey(tagSlugOrId);
  if (!ranking) return notFound();

  const homieHref = getHomieTcdbRankingHref(ranking);
  if (
    (await resolveCanonicalTagSlug(tagSlugOrId)) !==
    normalizeTagSlug(tagSlugOrId)
  ) {
    const query = await searchParams;
    redirect(
      query?.returnTo
        ? withDirectoryReturn(
            homieHref,
            safeDirectoryReturn(query.returnTo, "/cardattack/homies"),
          )
        : homieHref,
    );
  }
  const aliases = await getTagAliasSnapshot();
  const tagMetadata = await getStoredTagMetadataForHrefKind({
    slug: ranking.tag_slug,
    href: homieHref,
    hrefKind: "homie",
  });
  const chronicleTagMetadata =
    tagMetadata?.hrefKind === "homie" ? tagMetadata : null;
  const chronicleDisplayNames = chronicleTagMetadata
    ? listChronicleTagDisplayNames(chronicleTagMetadata.slug, aliases)
    : [];
  const [rankSnapshots, tradePartners] = await Promise.all([
    listHomieTcdbSnapshotHistory(ranking.homie_id),
    listTradePartnersForHomieFromDb(ranking.homie_id),
  ]);
  const relatedClans = chronicleTagMetadata
    ? await listIdentityAncestorGroups(chronicleTagMetadata.slug)
    : [];
  const taggedChronicles = chronicleTagMetadata
    ? await getIdentityTaggedPosts([
        chronicleTagMetadata.slug,
        ...relatedClans.map((clan) => clan.slug),
      ])
    : [];

  return (
    <RankingDetailPage
      sharePath={getHomieTcdbRankingHref(ranking)}
      title={ranking.name}
      eyebrow={`Jersey ${ranking.homie_id}`}
      summaryLayout="compact"
      navigation={
        <SectionLinks
          sections={[
            { id: "collection-summary-0", title: "Collection history" },
            (!!chronicleTagMetadata || tradePartners.length > 0) && {
              id: "homie-relationships",
              title: "Relationships",
            },
            chronicleTagMetadata && {
              id: "homie-chronicles",
              title: "Chronicles and names",
            },
          ]}
        />
      }
      summaryContent={
        rankSnapshots.length > 0 ? (
          <TcdbCardHistorySummary>
            <HomieCardCountSparkline
              title={ranking.name}
              snapshots={rankSnapshots}
            />
          </TcdbCardHistorySummary>
        ) : (
          <p>No snapshot history recorded yet.</p>
        )
      }
      fields={[
        {
          label: "TCDb Rank",
          value: formatRankingNumber(ranking.ranking),
        },
        {
          label: "Total Cards",
          value: formatRankingNumber(ranking.card_count),
        },
        {
          label: "Difference",
          value: formatRankingSigned(ranking.difference),
        },
        {
          label: "Ranking Updated",
          value: formatRankingDate(ranking.ranking_at),
        },
        {
          label: "Overall Trend",
          value: rankingTrendField(ranking.trend_overall),
        },
        {
          label: "Rank Trend",
          value: rankingTrendField(ranking.trend_rank),
        },
      ]}
    >
      <div id="homie-relationships" className="scroll-mt-24 space-y-5">
        {chronicleTagMetadata ? (
          <CollectionRelationships
            slug={chronicleTagMetadata.slug}
            displayName={chronicleTagMetadata.displayName}
            mode="subject"
          />
        ) : null}
        <TradePartnerRelations partners={tradePartners} />
        <RelatedIdentities
          title="Member of"
          identities={relatedClans}
          context="cardattack"
        />
      </div>
      <div id="homie-chronicles" className="scroll-mt-24 space-y-5">
        {chronicleTagMetadata ? (
          <ProfileChronicles
            identities={[chronicleTagMetadata, ...relatedClans]}
            tag={chronicleTagMetadata.slug}
            displayNames={chronicleDisplayNames}
            posts={taggedChronicles}
          />
        ) : null}
      </div>
    </RankingDetailPage>
  );
}
