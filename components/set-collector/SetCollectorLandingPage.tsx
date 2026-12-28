import ShortfallDetails from "./ShortfallDetails";
import { setShortfalls } from "@/lib/directory-state";
import CollectionDirectoryPage from "@/components/layout/CollectionDirectoryPage";
import SetCollectorListClient from "@/components/set-collector/SetCollectorListClient";
import type { SetCollectorSummaryRow } from "@/lib/set-collector-content";
import DirectoryOverview from "@/components/layout/DirectoryOverview";
import { Comparison } from "@/components/charts/Comparison";
import {
  setCollectorPageThemeVars,
  setCollectorTableThemeStyle,
} from "@/lib/set-collector-theme";

type SetCollectorLandingPageProps = {
  rows: SetCollectorSummaryRow[];
};

export function summarizeSets(
  rows: Pick<SetCollectorSummaryRow, "cardsMissing">[],
) {
  const buckets = setShortfalls.map((id, i) => ({
    id,
    name: i === 0 ? "1 card" : i + 1 + " cards",
    value: 0,
  }));
  let complete = 0,
    unmeasured = 0;
  for (const { cardsMissing: n } of rows) {
    if (n === undefined || !Number.isSafeInteger(n) || n < 0) unmeasured++;
    else if (n === 0) complete++;
    else if (n <= 10) buckets[n - 1].value++;
  }
  return {
    complete,
    unmeasured,
    near: buckets.reduce((sum, b) => sum + b.value, 0),
    items: rows.length === unmeasured ? [] : buckets,
  };
}
export default function SetCollectorLandingPage({
  rows,
}: SetCollectorLandingPageProps) {
  const { complete, unmeasured, near, items } = summarizeSets(rows);
  return (
    <CollectionDirectoryPage
      overview={
        <DirectoryOverview
          title="Set Collector"
          description="Find the sets I can finish with ten cards or fewer."
          statsLabel="Set progress"
          stats={[
            { label: "Tracked sets", value: rows.length },
            { label: "Complete", value: complete },
            { label: "1–10 away", value: near },
            { label: "Unmeasured", value: unmeasured },
          ]}
          selection={{
            visitKey: "sets-missing",
            items: items.map(({ id, value }) => ({
              id,
              details: <ShortfallDetails missing={id} count={value} />,
            })),
          }}
          chart={
            <Comparison
              overview
              title="Sets by cards missing"
              scope="All measured sets missing one through ten cards, grouped by exact shortfall."
              testId="sets-missing"
              items={items}
              unit="sets"
              empty={
                rows.length
                  ? "No set measurements available."
                  : "No tracked sets yet."
              }
            />
          }
        />
      }
      sectionId="set-collector-directory"
      sectionEyebrow="collection directory"
      sectionTitle="Tracked Sets"
      pageThemeStyle={setCollectorPageThemeVars}
      theme={{
        accent: "var(--collector-accent)",
        accentDeep: "var(--collector-accent-deep)",
        foreground: "var(--collector-pill-fg)",
        ink: "var(--collector-ink)",
        sectionAccent: "var(--collector-link)",
      }}
    >
      <SetCollectorListClient
        rows={rows}
        detailBasePath="/cardattack/set-collector"
        emptyMessage="No tracked sets have been added to Set Collector yet."
        tableAriaLabel="Set Collector tracked sets table"
        themeStyle={setCollectorTableThemeStyle}
      />
    </CollectionDirectoryPage>
  );
}
