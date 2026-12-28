import DataPageShell from "@/components/layout/DataPageShell";
import TCDBRankingTable, {
  clanRankingsToTableData,
} from "@/components/tcdb/TCDBRankingTable";
import { formatClanSportLabel } from "@/lib/tcdb-clan-format";
import {
  tcdbTradePageThemeVars,
  tcdbTradeTableThemeStyle,
} from "@/lib/tcdb-theme";
import ClanCollectionScoreboard from "./_components/ClanCollectionScoreboard";

import type { ClanRankingResponse } from "@/lib/data/tcdb-clans";
export default function ClanDirectoryPage({
  scoreboard,
  data,
}: {
  scoreboard: React.ComponentProps<typeof ClanCollectionScoreboard>["summary"];
  data: ClanRankingResponse;
}) {
  return (
    <DataPageShell contentClassName="space-y-8">
      <div style={tcdbTradePageThemeVars} className="space-y-4">
        <ClanCollectionScoreboard summary={scoreboard} />

        <section aria-labelledby="clan-rankings-heading" className="space-y-4">
          <h2 className="sr-only" id="clan-rankings-heading">
            Clan Rankings
          </h2>
          <TCDBRankingTable
            serverData={clanRankingsToTableData(data)}
            allowSort
            sportOptions={scoreboard.sports.map((value) => ({
              value,
              label: formatClanSportLabel(value),
            }))}
            labels={{
              searchPlaceholder: `Search ${scoreboard.tracked_clans} clan${scoreboard.tracked_clans === 1 ? "" : "s"}`,
              searchAriaLabel: "Search clans",
              identifierColumn: "Sport",
              emptyMessage: "No clan rankings match your filters.",
              emptyDatasetMessage: "No clan rankings are available yet.",
              tableAriaLabel: "TCDB clan rankings table",
            }}
            theme={{
              tableThemeStyle: tcdbTradeTableThemeStyle,
            }}
          />
        </section>
      </div>
    </DataPageShell>
  );
}
