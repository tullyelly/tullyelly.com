import { fireEvent, render, screen } from "@testing-library/react";
import { TcdbCardTrafficChartClient } from "@/components/chronicles/TcdbCardTrafficChartClient";
import type { TcdbCardTrafficDay } from "@/lib/tcdb-card-traffic";

jest.mock("recharts", () => ({
  ResponsiveContainer: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="responsive-container">{children}</div>
  ),
  LineChart: ({
    children,
    data,
  }: {
    children: React.ReactNode;
    data: TcdbCardTrafficDay[];
  }) => (
    <div data-testid="line-chart" data-points={JSON.stringify(data)}>
      {children}
    </div>
  ),
  CartesianGrid: () => <div data-testid="cartesian-grid" />,
  XAxis: () => <div data-testid="x-axis" />,
  YAxis: () => <div data-testid="y-axis" />,
  Tooltip: () => <div data-testid="tooltip" />,
  ReferenceDot: () => null,
  ReferenceLine: ({ x }: { x: string }) => (
    <div data-testid="reference-line" data-x={x} />
  ),
  Legend: () => <div data-testid="legend" />,
  Line: ({ dataKey, name }: { dataKey: string; name: string }) => (
    <div data-testid="line-series" data-key={dataKey} data-name={name} />
  ),
}));

const rows: TcdbCardTrafficDay[] = Array.from({ length: 10 }, (_, index) => {
  const day = String(20 + index).padStart(2, "0");

  return {
    date: `2026-06-${day}`,
    slot: index + 1,
    sent: 0,
    received: 0,
    sentTradeCount: 0,
    receivedTradeCount: 0,
    isChronicleDate: index === 5,
  };
});

describe("TcdbCardTrafficChartClient", () => {
  it("renders an empty state with all 10 zero dates", () => {
    render(<TcdbCardTrafficChartClient rows={rows} />);

    expect(
      screen.getByText("No TCDb card traffic in this 10-day window."),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(10);
  });

  it("renders a line chart with the provided 10-day traffic rows", () => {
    const trafficRows = rows.map((row) =>
      row.date === "2026-06-24"
        ? {
            ...row,
            sent: 9,
            received: 6,
            sentTradeCount: 2,
            receivedTradeCount: 1,
          }
        : row,
    );

    render(<TcdbCardTrafficChartClient rows={trafficRows} />);

    expect(screen.getByTestId("responsive-container")).toBeInTheDocument();
    const chartData = JSON.parse(
      screen.getByTestId("line-chart").getAttribute("data-points") ?? "[]",
    );
    expect(chartData).toHaveLength(10);
    expect(chartData[0].tick).toBe("Jun 20");
    expect(chartData[4]).toMatchObject({
      id: "2026-06-24",
      values: [{ value: 9 }, { value: 6 }],
    });
    expect(screen.getAllByTestId("reference-line")[0]).toHaveAttribute(
      "data-x",
      String(chartData[5].x),
    );
    expect(screen.getAllByTestId("line-series")).toHaveLength(2);
    expect(screen.getByLabelText("Chart legend")).toBeInTheDocument();
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole("combobox"), {
      target: { value: "2026-06-24" },
    });
    expect(
      screen.getByText("Sent: 9 cards across 2 trades", {
        selector: "[aria-live] p",
      }),
    ).toBeInTheDocument();
    fireEvent.change(screen.getByRole("combobox"), {
      target: { value: "2026-06-20" },
    });
    expect(
      screen.getByText("Received: 0 cards across 0 trades", {
        selector: "[aria-live] p",
      }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("option")).toHaveLength(10);
  });
});

it("resumes only the selected chart and rejects a removed date", () => {
  const data = rows.map((r) => ({ ...r, sent: 1 }));
  const charts = (left: typeof data) => (
    <>
      <TcdbCardTrafficChartClient instance="left" rows={left} />
      <TcdbCardTrafficChartClient instance="right" rows={data} />
    </>
  );
  const view = render(charts(data));
  fireEvent.change(screen.getAllByRole("combobox")[0], {
    target: { value: data[2].date },
  });
  fireEvent.click(screen.getAllByRole("button", { name: "Sent" })[0]);
  view.unmount();
  const restored = render(charts(data));
  expect(screen.getAllByRole("combobox")[0]).toHaveValue(data[2].date);
  expect(screen.getAllByRole("combobox")[1]).toHaveValue(data[5].date);
  expect(screen.getAllByRole("button", { name: "Sent" })[0]).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect(screen.getAllByRole("button", { name: "Both" })[1]).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  restored.rerender(charts(data.filter((r) => r !== data[2])));
  expect(screen.getAllByRole("combobox")[0]).toHaveValue(data[5].date);
});
