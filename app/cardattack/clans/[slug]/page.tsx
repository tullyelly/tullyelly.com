import CollectionRelationships from "@/components/identity/CollectionRelationships";
import { notFound } from "next/navigation";
import { Card } from "@ui";
import ClanCardCountSparkline from "@/components/tcdb/ClanCardCountSparkline";
import TcdbCardHistorySummary from "@/components/tcdb/TcdbCardHistorySummary";
import TradePartnerRelations from "@/components/tcdb/TradePartnerRelations";
import RankingDetailPage, {
  formatRankingDate,
  formatRankingNumber,
  formatRankingSigned,
  rankingTrendField,
} from "@/components/tcdb/RankingDetailPage";
import SquadMemberPosts from "@/components/unclejimmy/SquadMemberPosts";
import { getIdentityTaggedPosts } from "@/lib/identity-chronicles";
import type { ChronicleTagDisplayName } from "@/lib/chronicle-person-tags";
import { listChronicleTagDisplayNames } from "@/lib/chronicle-person-tags";
import {
  getTcdbClanRankingsBySlug,
  listClanTcdbSnapshotHistory,
} from "@/lib/data/tcdb-clans";
import { buildMetadata } from "@/lib/seo/builders";
import type { TagMetadata } from "@/lib/tags-server";
import { getStoredTagMetadataForHrefKind } from "@/lib/tags-server";
import { formatClanSportLabel } from "@/lib/tcdb-clan-format";
import {
  getTcdbClanRankingHref,
  TCDB_CLAN_RANKINGS_PATH,
} from "@/lib/tcdb-clan-routes";
import { canonicalFor } from "@/lib/seo/url";
import { listTradePartnersForClanFromDb } from "@/lib/tcdb-trade-partners-db";
import {
  listGroupMembers,
  listIdentityDescendants,
  listIdentityGroups,
} from "@/lib/identity-server";
import RelatedIdentities from "@/components/identity/RelatedIdentities";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const rankings = await getTcdbClanRankingsBySlug(slug);

  if (rankings.length === 0) {
    return buildMetadata({
      title: "Not found",
      description: "The requested clan ranking could not be located.",
      canonical: canonicalFor(getTcdbClanRankingHref({ slug })),
      robots: { index: false, follow: false },
    });
  }

  const ranking = rankings[0];
  const sports = rankings.map((row) => formatClanSportLabel(row.sport));

  return buildMetadata({
    title: `${ranking.name}; ${ranking.slug}`,
    description: `TCDB clan rankings for ${ranking.name}; current sports include ${sports.join(", ")}.`,
    canonical: canonicalFor(getTcdbClanRankingHref(ranking)),
    robots: { index: true, follow: true },
    type: "website",
    twitterCard: "summary_large_image",
  });
}

type PageProps = {
  params: Promise<{ slug: string }>;
};

function pluralize(count: number, singular: string, plural = `${singular}s`) {
  return `${count} ${count === 1 ? singular : plural}`;
}

function ClanChronicleDisplayNamesSection({
  tagMetadata,
  displayNames,
}: {
  tagMetadata: TagMetadata;
  displayNames: ChronicleTagDisplayName[];
}) {
  const totalTagUses = displayNames.reduce(
    (total, variant) => total + variant.count,
    0,
  );

  return (
    <Card
      as="section"
      className="border-[color:var(--trade-border)] bg-[color:var(--trade-off-white)]"
    >
      <div className="min-w-0">
        <p className="text-[0.68rem] font-semibold uppercase leading-tight text-[color:var(--trade-rust-deep)] opacity-80 md:text-[0.72rem]">
          chronicle display names for {tagMetadata.displayName.toLowerCase()}
        </p>
      </div>

      <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        <li className="min-w-0 rounded-xl border border-[color:var(--trade-border)] bg-white px-3.5 py-3">
          <div className="flex min-w-0 items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="text-[0.68rem] font-semibold uppercase leading-tight text-[color:var(--trade-rust-deep)] opacity-80 md:text-[0.72rem]">
                Default tag
              </div>
              <div className="mt-1 truncate text-sm font-semibold leading-none text-[color:var(--trade-blue)]">
                #{tagMetadata.slug}
              </div>
            </div>
            <div className="shrink-0 text-right">
              <div className="text-[0.68rem] font-semibold uppercase leading-tight text-[color:var(--trade-rust-deep)] opacity-80 md:text-[0.72rem]">
                Total uses
              </div>
              <div className="mt-1 text-sm font-semibold leading-none text-[color:var(--trade-charcoal)]">
                {pluralize(totalTagUses, "mention")}
              </div>
            </div>
          </div>
        </li>
        {displayNames.map((variant) => (
          <li
            key={variant.displayName}
            className="min-w-0 rounded-xl border border-[color:var(--trade-border)] bg-white px-3.5 py-3"
          >
            <div className="truncate text-sm font-semibold text-[color:var(--trade-charcoal)]">
              {variant.displayName}
            </div>
            <div className="mt-1 text-xs font-medium leading-snug text-[color:var(--trade-muted)]">
              {pluralize(variant.count, "mention")} across{" "}
              {pluralize(variant.chronicleCount, "chronicle")}
            </div>
          </li>
        ))}
      </ul>

      {displayNames.length === 0 ? (
        <p className="mt-4 text-sm leading-6 text-[color:var(--trade-muted)]">
          No Chronicle display names found for this clan tag yet.
        </p>
      ) : null}
    </Card>
  );
}

export default async function Page({ params }: PageProps) {
  const { slug } = await params;
  const rankings = await getTcdbClanRankingsBySlug(slug);
  if (rankings.length === 0) return notFound();

  const ranking = rankings[0];
  const clanHref = getTcdbClanRankingHref(ranking);
  const tagMetadata = await getStoredTagMetadataForHrefKind({
    slug: ranking.slug,
    href: clanHref,
    hrefKind: "clan",
  });
  const chronicleTagMetadata =
    tagMetadata?.hrefKind === "clan" ? tagMetadata : null;
  const chronicleDisplayNames = chronicleTagMetadata
    ? listChronicleTagDisplayNames(chronicleTagMetadata.slug)
    : [];
  const [rankSnapshots, tradePartners] = await Promise.all([
    listClanTcdbSnapshotHistory(ranking.clan_id),
    listTradePartnersForClanFromDb(ranking.clan_id),
  ]);
  const [parentClans, relatedMembers, descendants] = chronicleTagMetadata
    ? await Promise.all([
        listIdentityGroups(chronicleTagMetadata.slug),
        listGroupMembers(chronicleTagMetadata.slug),
        listIdentityDescendants(chronicleTagMetadata.slug),
      ])
    : [[], [], []];
  const inheritedHomieTags = descendants
    .filter((descendant) => descendant.metadata.kind === "person")
    .map((descendant) => descendant.slug);
  const taggedChronicles = chronicleTagMetadata
    ? await getIdentityTaggedPosts([
        chronicleTagMetadata.slug,
        ...inheritedHomieTags,
      ])
    : [];
  const rankSnapshotsBySport = new Map<string, typeof rankSnapshots>();
  for (const snapshot of rankSnapshots) {
    const snapshotsForSport = rankSnapshotsBySport.get(snapshot.sport) ?? [];
    snapshotsForSport.push(snapshot);
    rankSnapshotsBySport.set(snapshot.sport, snapshotsForSport);
  }

  return (
    <RankingDetailPage
      title={ranking.name}
      eyebrow={`Clan ${ranking.slug}`}
      topHref={TCDB_CLAN_RANKINGS_PATH}
      topLabel="Back to clans"
      summaryLayout="compact"
      fieldGroups={rankings.map((row) => {
        const sportSnapshots = rankSnapshotsBySport.get(row.sport) ?? [];

        return {
          title: formatClanSportLabel(row.sport),
          content:
            sportSnapshots.length > 0 ? (
              <TcdbCardHistorySummary>
                <ClanCardCountSparkline
                  title={formatClanSportLabel(row.sport) + " · Card history"}
                  snapshots={sportSnapshots}
                />
              </TcdbCardHistorySummary>
            ) : (
              <p className="text-sm text-muted-foreground">
                No snapshot history is recorded for this sport yet.
              </p>
            ),
          fields: [
            {
              label: "TCDb Rank",
              value: formatRankingNumber(row.ranking),
            },
            {
              label: "Total Cards",
              value: formatRankingNumber(row.card_count),
            },
            {
              label: "Difference",
              value: formatRankingSigned(row.difference),
            },
            {
              label: "Ranking Updated",
              value: formatRankingDate(row.ranking_at),
            },
            {
              label: "Overall Trend",
              value: rankingTrendField(row.trend_overall),
            },
            {
              label: "Rank Trend",
              value: rankingTrendField(row.trend_rank),
            },
          ],
        };
      })}
    >
      <nav aria-label="On this page" className="flex flex-wrap gap-3">
        {rankings.map((row, index) => (
          <a
            key={row.sport}
            href={`#collection-summary-${index}`}
            className="link-blue"
          >
            {formatClanSportLabel(row.sport)} history
          </a>
        ))}
        <a href="#clan-memberships" className="link-blue">
          Members and relationships
        </a>
        {chronicleTagMetadata ? (
          <a href="#clan-chronicles" className="link-blue">
            Chronicles and names
          </a>
        ) : null}
      </nav>
      <div id="clan-memberships" className="scroll-mt-24 space-y-5">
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
          identities={parentClans}
          context="cardattack"
        />
        {relatedMembers.length === 0 ? (
          <Card as="section">
            <h2 className="text-xl font-semibold">Members</h2>
            <p>No members are recorded yet.</p>
          </Card>
        ) : null}
        <RelatedIdentities
          title="Members"
          identities={relatedMembers}
          context="cardattack"
        />
      </div>
      <div id="clan-chronicles" className="scroll-mt-24 space-y-5">
        {chronicleTagMetadata ? (
          <ClanChronicleDisplayNamesSection
            tagMetadata={chronicleTagMetadata}
            displayNames={chronicleDisplayNames}
          />
        ) : null}
        {chronicleTagMetadata ? (
          <SquadMemberPosts
            tag={chronicleTagMetadata.slug}
            posts={taggedChronicles}
            includesAffiliatedMembers={inheritedHomieTags.length > 0}
          />
        ) : null}
      </div>
    </RankingDetailPage>
  );
}
