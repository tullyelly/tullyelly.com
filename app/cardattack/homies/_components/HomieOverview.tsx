import {
  CollectionMeasurement,
  MentionCount,
} from "@/components/directory/ChronicleMentions";
import OverviewProfileLink from "@/components/directory/OverviewProfileLink";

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
              <CollectionMeasurement
                cardCount={person.cardCount}
                rank={person.rank}
                measured={person.measured}
              />
              <MentionCount {...person} />
            </>
          ),
        })),
      }}
      chart={<HomieTagUsageSummary rows={tagUsage} />}
    />
  );
}
