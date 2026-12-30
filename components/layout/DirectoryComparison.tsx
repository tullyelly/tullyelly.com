import type { ComponentProps, ReactNode } from "react";
import DirectoryOverview from "./DirectoryOverview";
import { Comparison } from "@/components/charts/Comparison";

type Choice = { id: string; name: string; value: number; details: ReactNode };
type Props = Omit<
  ComponentProps<typeof DirectoryOverview>,
  "chart" | "selection"
> & {
  choices: Choice[];
  comparison: string;
  scope: string;
  unit: string;
  visitKey: string;
};

export default function DirectoryComparison({
  choices,
  comparison,
  scope,
  unit,
  visitKey,
  ...header
}: Props) {
  const items = choices
    .filter((c) => Number.isFinite(c.value) && c.value > 0)
    .sort(
      (a, b) =>
        b.value - a.value ||
        a.name.localeCompare(b.name, "en") ||
        a.id.localeCompare(b.id, "en"),
    )
    .slice(0, 10);
  return (
    <DirectoryOverview
      {...header}
      selection={{ visitKey, items }}
      chart={
        items.length > 1 ? (
          <Comparison
            overview
            items={items}
            title={comparison}
            scope={scope}
            unit={unit}
            testId={visitKey}
            empty="No observations"
          />
        ) : null
      }
    />
  );
}
