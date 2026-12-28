const formatCards = new Intl.NumberFormat("en-US").format;
import OverviewProfileLink from "@/components/directory/OverviewProfileLink";
import { fmtDate } from "@/lib/datetime";
import DirectoryOverview from "@/components/layout/DirectoryOverview";
import type { HomieDirectoryRow } from "@/lib/data/homies";
import type { HomieTagUsageDatum } from "./HomieTagUsageChart";
import HomieTagUsageSummary from "./HomieTagUsageSummary";

export default function HomieOverview({
  rows,
  tagUsage,
  actions,
}: {
  rows: Pick<HomieDirectoryRow, "ranking">[];
  tagUsage: (HomieTagUsageDatum & {
    cardCount: number | null;
    rank: number | null;
    measured: string | null;
  })[];
  actions?: React.ReactNode;
}) {
  const ranks = rows.flatMap(({ ranking }) =>
    ranking !== null && Number.isSafeInteger(ranking) && ranking > 0
      ? [ranking]
      : [],
  );
  return (
    <DirectoryOverview
      title="Homies"
      description="See who I write about most and where my collections rank on TCDb."
      actions={actions}
      statsLabel="Public roster"
      stats={[
        { label: "Homies", value: rows.length },
        { label: "Ranked", value: ranks.length },
        { label: "Top 10", value: ranks.filter((n) => n <= 10).length },
        { label: "#1 rankings", value: ranks.filter((n) => n === 1).length },
      ]}
      selection={{
        visitKey: "homie-mentions",
        items: tagUsage.map((person) => ({
          id: person.tag,
          details: (
            <>
              <OverviewProfileLink
                directory="/cardattack/homies"
                href={person.href}
              >
                {person.name}
              </OverviewProfileLink>
              <div>
                {person.cardCount === null
                  ? "Cards unavailable"
                  : formatCards(person.cardCount) +
                    (person.cardCount === 1 ? " card" : " cards")}{" "}
                ·{" "}
                {person.rank !== null &&
                Number.isSafeInteger(person.rank) &&
                person.rank > 0
                  ? "TCDb #" + person.rank
                  : "Unranked"}
                {person.measured && (
                  <>
                    {" "}
                    ·{" "}
                    <time
                      dateTime={person.measured}
                      title="TCDb measurement date"
                    >
                      {fmtDate(person.measured, "UTC", "short")}
                    </time>
                  </>
                )}
              </div>
              <div>
                {person.count} {person.count === 1 ? "mention" : "mentions"}{" "}
                across {person.chronicleCount} published{" "}
                {person.chronicleCount === 1 ? "Chronicle" : "Chronicles"}
              </div>
            </>
          ),
        })),
      }}
      chart={<HomieTagUsageSummary rows={tagUsage} />}
    />
  );
}
