import { render, screen } from "@testing-library/react";
import {
  archiveRows,
  archiveTotal,
  TrafficChart,
} from "@/components/analytics/TrafficChart";

test("verified counts above chart precision receive an honest explanation and exact-value guidance", () => {
  render(
    <TrafficChart
      rows={[
        { day: "2026-10-01", views: "9007199254740993" },
        { day: "2026-10-02", views: null },
        { day: "2026-10-03", views: "0" },
      ]}
    />,
  );
  expect(screen.getByRole("status")).toHaveTextContent(
    "Some verified counts exceed chart precision",
  );
  expect(screen.getByRole("status")).toHaveTextContent(
    "See Daily values for their exact counts",
  );
  expect(
    screen.getByText(/unverified days or counts exceeding chart precision/),
  ).toBeInTheDocument();
});

test("ordinary verified zero and missing days retain the ordinary gap explanation", () => {
  render(
    <TrafficChart
      rows={[
        { day: "2026-10-01", views: "0" },
        { day: "2026-10-02", views: null },
      ]}
    />,
  );
  expect(screen.queryByRole("status")).not.toBeInTheDocument();
  expect(
    screen.getByText(/Gaps represent unverified days/),
  ).toBeInTheDocument();
});

test("private chart labels whole-site scope while preserving exact-count guidance", () => {
  render(
    <TrafficChart
      scope="sitewide"
      rows={[{ day: "2026-10-01", views: "9007199254740993" }]}
    />,
  );
  expect(
    screen.getByText(/Daily archived whole-site page views/),
  ).toBeInTheDocument();
  expect(screen.getByRole("status")).toHaveTextContent(
    "exceed chart precision",
  );
});

test("isolated zero and oversized values stay exact across missing days", () => {
  const data = archiveRows(
    [null, "0", null, "9007199254740993"].map((views, i) => ({
      day: "2026-01-0" + (i + 1),
      views,
    })),
  );
  expect(data.map((r) => r.values[0].value)).toEqual([null, 0, null, null]);
  expect(archiveTotal(data)).toContain(
    "9,007,199,254,740,993 views across 2 of 4",
  );
});
