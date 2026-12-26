import { fireEvent, render, screen } from "@testing-library/react";
import ClanCardCountSparkline from "@/components/tcdb/ClanCardCountSparkline";

jest.mock("recharts", () => ({
  ResponsiveContainer: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="responsive-container">{children}</div>
  ),
  LineChart: ({
    children,
    data,
  }: {
    children: React.ReactNode;
    data: unknown[];
  }) => (
    <div data-testid="line-chart" data-points={JSON.stringify(data)}>
      {children}
    </div>
  ),
  XAxis: () => <div data-testid="x-axis" />,
  YAxis: ({ dataKey }: { dataKey: string }) => (
    <div data-testid="y-axis" data-key={dataKey} />
  ),
  ReferenceDot: () => null,
  Tooltip: () => <div data-testid="tooltip" />,
  Line: ({ dataKey }: { dataKey: string }) => (
    <div data-testid="line-series" data-key={dataKey} />
  ),
}));

describe("ClanCardCountSparkline", () => {
  it("renders no chart when snapshot history is empty", () => {
    render(<ClanCardCountSparkline snapshots={[]} />);

    expect(
      screen.queryByTestId("clan-card-count-sparkline"),
    ).not.toBeInTheDocument();
  });

  it("renders each snapshot date as total card-count chart data", () => {
    render(
      <ClanCardCountSparkline
        snapshots={[
          {
            clan_id: 12,
            sport: "basketball",
            card_count: 600,
            ranking: 2,
            ranking_at: "2026-04-01",
            difference: 4,
          },
          {
            clan_id: 12,
            sport: "basketball",
            card_count: 650,
            ranking: 1,
            ranking_at: "2026-05-01",
            difference: 8,
          },
        ]}
      />,
    );

    expect(screen.getByTestId("clan-card-count-sparkline")).toBeInTheDocument();
    expect(screen.getByRole("slider")).toHaveValue("1");
    expect(screen.getByText(/Latest/)).toHaveTextContent("650 cards");
    fireEvent.click(screen.getByText("Rank"));
    expect(screen.getByText(/Up 1 place/)).toBeInTheDocument();
    fireEvent.change(screen.getByRole("slider"), { target: { value: "0" } });
    expect(
      screen.getByText("#2", { selector: "[aria-live] p" }),
    ).toBeInTheDocument();
  });
});
