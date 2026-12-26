import { fireEvent, render, screen, within } from "@testing-library/react";
import { Explorer } from "@/components/charts/Explorer";
import { dated, measured } from "@/components/charts/model";
jest.mock("@/components/charts/Plots", () => ({
  action: "",
  HistoryPlot: () => null,
}));
test("keeps selection through expansion, missing readings and reset", () => {
  const rows = [null, 0].map((n, i) =>
    dated("2026-01-0" + (i + 1), [measured(n, "cards")]),
  );
  render(
    <Explorer
      rows={rows}
      series={[{ name: "Cards", unit: "cards" }]}
      title="Collection"
      scope="Two snapshots"
      testId="test"
    />,
  );
  const slider = screen.getByRole("slider");
  expect(slider).toHaveAccessibleName("Collection observation");
  fireEvent.change(slider, { target: { value: "0" } });
  fireEvent.click(screen.getByText(/Expand/));
  const dialog = within(screen.getByRole("dialog"));
  expect(dialog.getByRole("slider")).toHaveAttribute(
    "aria-valuetext",
    expect.stringContaining("Not recorded"),
  );
  fireEvent.click(dialog.getByText("Reset"));
  expect(dialog.getByRole("slider")).toHaveValue("1");
  fireEvent.click(dialog.getByText(/Close/));
  expect(slider).toHaveValue("1");
});
