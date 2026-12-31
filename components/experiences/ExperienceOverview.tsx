import type { DirectoryItem } from "@/lib/experiences/reader";
import DirectoryComparison from "@/components/layout/DirectoryComparison";
import OverviewProfileLink from "@/components/directory/OverviewProfileLink";
import { fmtDate } from "@/lib/datetime";

/** Supply a complete single-collection projection, never a current page slice. */
export function ExperienceOverview({
  rows,
  title,
  description,
  directory,
  metric,
  unit,
  subjectLabel,
}: {
  rows: DirectoryItem[];
  title: string;
  description: string;
  directory: string;
  metric: "visit" | "action" | "measure";
  unit: string;
  subjectLabel: string;
}) {
  if (
    new Set(rows.map((row) => row.collection)).size > 1 ||
    new Set(rows.map((row) => row.id)).size !== rows.length
  )
    throw Error("Expected distinct subjects from one collection");
  const latest = rows
    .flatMap((r) => (r.latest ? [r.latest] : []))
    .sort((a, b) => a.localeCompare(b))
    .at(-1);
  return (
    <DirectoryComparison
      title={title}
      description={description}
      statsLabel={title + " totals"}
      stats={[
        { label: subjectLabel, value: rows.length },
        {
          label: unit,
          value: rows.reduce((total, r) => total + r.counts[metric], 0),
        },
        {
          label: "Latest activity",
          value: latest ? fmtDate(latest) : "Unknown",
        },
      ]}
      choices={rows.map((row) => ({
        id: row.id,
        name: [row.name, row.location].filter(Boolean).join(" · "),
        value: row.counts[metric],
        details: (
          <OverviewProfileLink href={row.href} directory={directory}>
            {row.name}
          </OverviewProfileLink>
        ),
      }))}
      comparison={unit + " by subject"}
      scope={title}
      unit={unit}
      visitKey={"experience-" + (rows[0]?.collection ?? "empty")}
    />
  );
}
