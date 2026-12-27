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
