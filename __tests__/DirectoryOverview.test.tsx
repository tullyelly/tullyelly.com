import { render, screen } from "@testing-library/react";
import DirectoryOverview from "@/components/layout/DirectoryOverview";
import { Comparison } from "@/components/charts/Comparison";
jest.mock("recharts", () => ({ ResponsiveContainer: () => null }));
test.each([0, 1, 4, 10])("overview with %i observations", (n) => {
  const items = Array.from({ length: n }, (_, i) => ({
    id: String(i),
    name: "Long".repeat(20) + i,
    value: [100000, 1, 1, null, 0][i] ?? (i === 3 ? null : 0),
  }));
  render(
    <DirectoryOverview
      title="Roster"
      description="Browse."
      statsLabel="Totals"
      stats={[{ label: "People", value: n }]}
      chart={
        <Comparison
          overview
          title="Counts"
          items={items}
          scope="All"
          unit="cards"
          testId="counts"
          empty="Empty"
        />
      }
    />,
  );
  expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  expect(
    screen.getByText(n === 0 ? "Empty" : n === 10 ? /All 10/ : /Expand/),
  ).toBeInTheDocument();
});
