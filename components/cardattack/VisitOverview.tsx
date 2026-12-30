import { fmtDate } from "@/lib/datetime";
import DirectoryComparison from "@/components/layout/DirectoryComparison";
import ApplyDirectoryFilter from "@/components/directory/ApplyDirectoryFilter";
import { visitsByState } from "./visitDirectoryRows";
export default function VisitOverview({
  rows,
  places,
  title,
  description,
  stats,
}: {
  rows: Parameters<typeof visitsByState>[0];
  places: "shops" | "locations";
  title: string;
  description: string;
  stats: { label: string; value: string }[];
}) {
  return (
    <DirectoryComparison
      title={title}
      description={description}
      stats={stats}
      statsLabel="Visit totals"
      comparison="Visits by state"
      scope={"Recorded visits across all " + places + " with a known state."}
      unit="visits"
      visitKey={"visit-" + places}
      choices={visitsByState(rows).map((g) => ({
        id: g.state,
        name: g.state,
        value: g.visits,
        details: (
          <>
            <p className="!m-0">
              {g.state} · {g.places}{" "}
              {g.places === 1 ? places.slice(0, -1) : places} · {g.visits}{" "}
              {g.visits === 1 ? "visit" : "visits"}
            </p>
            <p className="!m-0">
              Latest visit{" "}
              {g.latest
                ? fmtDate(g.latest, "America/Chicago", "long")
                : "unavailable"}
            </p>
            <ApplyDirectoryFilter
              field="state"
              value={g.state}
              label={"Show " + places + " in " + g.state}
            />
          </>
        ),
      }))}
    />
  );
}
