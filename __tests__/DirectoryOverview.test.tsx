import DirectoryComparison from "@/components/layout/DirectoryComparison";
import { fireEvent, within, render, screen } from "@testing-library/react";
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

test("one selected summary survives expansion and recovers from a removed observation", () => {
  const items = ["A", "B"].map((name, i) => ({ name, id: name, value: i }));
  function view(data: typeof items) {
    return (
      <DirectoryOverview
        title="People"
        statsLabel="Roster"
        stats={[]}
        description="Browse."
        selection={{
          visitKey: "test-roster",
          items: data.map(({ id }) => ({ id, details: "Selected " + id })),
        }}
        chart={
          <Comparison
            overview
            items={data}
            title="Counts"
            scope="All"
            testId="people"
            unit="cards"
            empty="Empty"
          />
        }
      />
    );
  }
  const { rerender } = render(view(items));
  expect(screen.getByText("Selected A")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /B 1 card/ }));
  expect(screen.getByText("Selected B")).toBeInTheDocument();
  fireEvent.click(screen.getByText(/Expand/));
  expect(
    within(screen.getByRole("dialog")).getByText("Selected B"),
  ).toBeInTheDocument();
  fireEvent.click(screen.getByText(/Close/));
  rerender(view(items.slice(0, 1)));
  expect(screen.getByText("Selected A")).toBeInTheDocument();
  rerender(view([]));
  expect(screen.queryByText(/Selected/)).toBeNull();
});

test("keeps zero, drops absent facts and hides a comparison with no choice", () => {
  render(
    <DirectoryComparison
      title="Places"
      description="Browse."
      statsLabel="Totals"
      stats={[
        { label: "Known", value: 0 },
        { label: "Missing", value: null },
      ]}
      choices={[{ id: "one", name: "Only", value: 1, details: "Preview" }]}
      comparison="By state"
      scope="All"
      unit="visits"
      visitKey="test-visits"
    />,
  );
  expect(screen.getByText("0")).toBeVisible();
  expect(screen.queryByText("Missing")).toBeNull();
  expect(screen.queryByText("Preview")).toBeNull();
  expect(screen.queryByText("By state")).toBeNull();
});

test("applying a preview keeps search and sort and resets paging", async () => {
  const { default: ApplyDirectoryFilter } =
    await import("@/components/directory/ApplyDirectoryFilter");
  window.history.replaceState(null, "", "/shaolin?q=lost&sort=oldest&page=4");
  render(
    <ApplyDirectoryFilter
      field="alterEgo"
      value="cardattack"
      label="Show cardattack"
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Show cardattack" }));
  expect(location.search).toBe("?q=lost&sort=oldest&alterEgo=cardattack");
});
