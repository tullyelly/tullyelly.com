import { fmtDate } from "@/lib/datetime";
import OverviewProfileLink from "@/components/directory/OverviewProfileLink";
import { Comparison } from "@/components/charts/Comparison";

const formatCards = new Intl.NumberFormat("en-US").format;

export type MentionDatum = {
  tag: string;
  name: string;
  count: number;
  chronicleCount: number;
  href: string;
};
export default function ChronicleMentions({
  directory,
  rows,
}: {
  directory: "/cardattack/homies" | "/cardattack/clans";
  rows: MentionDatum[];
}) {
  return (
    <Comparison
      overview
      items={rows.map((r) => ({
        id: r.tag,
        name: r.name,
        value: r.count,
        selectedLink: (
          <OverviewProfileLink
            directory={directory}
            href={r.href}
            className="link-blue text-sm font-normal"
          >
            #{r.tag}
          </OverviewProfileLink>
        ),
        detail: `${r.chronicleCount} distinct Chronicle${r.chronicleCount === 1 ? "" : "s"}`,
      }))}
      unit="mentions"
      title="Chronicle mentions"
      scope="Top ten across all published Chronicles, independent of directory filters."
      testId={
        directory === "/cardattack/clans"
          ? "clan-tag-usage-chart"
          : "homie-tag-usage-chart"
      }
      empty={`No ${directory === "/cardattack/clans" ? "clan" : "homie"} tags have been used in published Chronicles yet.`}
    />
  );
}

export function CollectionMeasurement({
  cardCount,
  rank,
  measured,
  sport,
}: {
  cardCount: number | null;
  rank: number | null;
  measured: string | null;
  sport?: string;
}) {
  return (
    <div>
      {sport && sport + " · "}
      {cardCount === null
        ? "Cards unavailable"
        : formatCards(cardCount) + (cardCount === 1 ? " card" : " cards")}{" "}
      ·{" "}
      {rank !== null && Number.isSafeInteger(rank) && rank > 0
        ? "TCDb #" + rank
        : "Unranked"}
      {measured && (
        <>
          {" "}
          ·{" "}
          <time dateTime={measured} title="TCDb measurement date">
            {fmtDate(measured, "UTC", "short")}
          </time>
        </>
      )}
    </div>
  );
}
export function MentionCount({
  count,
  chronicleCount,
}: Pick<MentionDatum, "count" | "chronicleCount">) {
  return (
    <div>
      {count} {count === 1 ? "mention" : "mentions"} across {chronicleCount}{" "}
      published {chronicleCount === 1 ? "Chronicle" : "Chronicles"}
    </div>
  );
}
