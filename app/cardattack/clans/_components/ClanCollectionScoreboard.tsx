import OverviewProfileLink from "@/components/directory/OverviewProfileLink";
import {
  getTcdbClanRankingHref,
  TCDB_CLAN_RANKINGS_PATH,
} from "@/lib/tcdb-clan-routes";
import type { ClanCollectionScoreboard as ClanCollectionScoreboardData } from "@/lib/data/tcdb-clans";
import DirectoryOverview from "@/components/layout/DirectoryOverview";
import ChronicleMentions, {
  CollectionMeasurement,
  MentionCount,
} from "@/components/directory/ChronicleMentions";
import type { ChroniclePersonTagCount } from "@/lib/chronicle-person-tags";
import { formatClanSportLabel } from "@/lib/tcdb-clan-format";

type ClanCollectionScoreboardProps = {
  summary: Omit<ClanCollectionScoreboardData, "measurements"> & {
    mentions: (ChroniclePersonTagCount & {
      rankings: ClanCollectionScoreboardData["measurements"];
    })[];
  };
};

const integerFormatter = new Intl.NumberFormat("en-US");

export default function ClanCollectionScoreboard({
  summary,
}: ClanCollectionScoreboardProps) {
  const rows = summary.mentions.map(({ rankings, ...usage }) => ({
    ...usage,
    rankings,
    name: rankings[0].name,
    href: getTcdbClanRankingHref(rankings[0]),
  }));
  const stats = [
    { label: "Clans", value: summary.tracked_clans },
    { label: "Cards", value: summary.total_current_cards },
    { label: "#1 Rankings", value: summary.number_one_rankings },
    { label: "Sports", value: summary.sports.length },
  ];

  return (
    <DirectoryOverview
      title="Clans"
      description="See which teams I write about most and where my collections rank on TCDb."
      statsLabel="Clan collection scoreboard"
      stats={stats.map(({ label, value }) => ({
        label,
        value: integerFormatter.format(value),
      }))}
      selection={{
        visitKey: "clan-mentions",
        items: rows.map((row) => ({
          id: row.tag,
          details: (
            <>
              <OverviewProfileLink
                directory={TCDB_CLAN_RANKINGS_PATH}
                href={row.href}
              >
                {row.name}
              </OverviewProfileLink>
              {row.rankings.map((r) => (
                <CollectionMeasurement
                  key={r.slug + ":" + r.sport}
                  sport={
                    row.rankings.length > 1
                      ? formatClanSportLabel(r.sport)
                      : undefined
                  }
                  cardCount={r.card_count}
                  rank={r.ranking}
                  measured={r.ranking_at}
                />
              ))}
              <MentionCount {...row} />
            </>
          ),
        })),
      }}
      chart={
        <ChronicleMentions directory={TCDB_CLAN_RANKINGS_PATH} rows={rows} />
      }
    />
  );
}
