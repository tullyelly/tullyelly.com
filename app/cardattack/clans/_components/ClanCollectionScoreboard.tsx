import OverviewProfileLink from "@/components/directory/OverviewProfileLink";
import {
  getTcdbClanRankingHref,
  TCDB_CLAN_RANKINGS_PATH,
} from "@/lib/tcdb-clan-routes";
import type { ClanCollectionScoreboard as ClanCollectionScoreboardData } from "@/lib/data/tcdb-clans";
import DirectoryOverview from "@/components/layout/DirectoryOverview";
import { Comparison } from "@/components/charts/Comparison";
import { formatClanSportLabel } from "@/lib/tcdb-clan-format";

type ClanCollectionScoreboardProps = {
  summary: ClanCollectionScoreboardData;
};

const integerFormatter = new Intl.NumberFormat("en-US");

export default function ClanCollectionScoreboard({
  summary,
}: ClanCollectionScoreboardProps) {
  const stats = [
    { label: "Clans", value: summary.tracked_clans },
    { label: "Cards", value: summary.total_current_cards },
    { label: "#1 Rankings", value: summary.number_one_rankings },
    { label: "Sports", value: summary.sports.length },
  ];

  return (
    <DirectoryOverview
      title="Clans"
      description="Explore my team collections by sport and see where each one ranks on TCDb."
      statsLabel="Clan collection scoreboard"
      stats={stats.map(({ label, value }) => ({
        label,
        value: integerFormatter.format(value),
      }))}
      selection={{
        visitKey: "clan-cards",
        items: summary.sportTotals.map(({ sport, teams, cards, leader }) => ({
          id: sport,
          details: (
            <>
              <strong>{formatClanSportLabel(sport)}</strong> · {teams}{" "}
              {teams === 1 ? "team" : "teams"} ·{" "}
              {integerFormatter.format(cards)} {cards === 1 ? "card" : "cards"}
              <div>
                {leader ? (
                  <>
                    <div>
                      <OverviewProfileLink
                        directory={TCDB_CLAN_RANKINGS_PATH}
                        href={getTcdbClanRankingHref(leader)}
                      >
                        {leader.name}
                      </OverviewProfileLink>
                    </div>
                    Best TCDb rank: #{leader.rank}
                    {leader.tied > 0
                      ? ` (tied with ${leader.tied} other${leader.tied === 1 ? "" : "s"})`
                      : ""}
                  </>
                ) : (
                  "Rank unavailable"
                )}
              </div>
            </>
          ),
        })),
      }}
      chart={
        <Comparison
          overview
          items={summary.sportTotals.map(({ sport, cards }) => ({
            id: sport,
            name: formatClanSportLabel(sport),
            value: cards,
          }))}
          title="Clan cards by sport"
          unit="cards"
          scope="Current card counts across all clan rankings, including teams in multiple sports."
          testId="clan-cards"
          empty="No clan rankings yet."
        />
      }
    />
  );
}
