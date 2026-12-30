import { screen, render, fireEvent } from "@testing-library/react";
import { StrictMode } from "react";
import { setAnalyticsRecorder } from "@/lib/analytics";
import {
  searchCompleted,
  searchSelected,
  withoutSearchURL,
} from "@/lib/search/metrics";
import SearchMeasurement from "@/components/navigation/SearchMeasurement";

const previous = process.env.NEXT_PUBLIC_ANALYTICS_ENABLED;
afterEach(() => {
  setAnalyticsRecorder(null);
  if (previous === undefined) delete process.env.NEXT_PUBLIC_ANALYTICS_ENABLED;
  else process.env.NEXT_PUBLIC_ANALYTICS_ENABLED = previous;
});
test("disabled recorder stays silent and automatic search URL capture is dropped", () => {
  process.env.NEXT_PUBLIC_ANALYTICS_ENABLED = "0";
  const record = jest.fn();
  setAnalyticsRecorder(record);
  searchCompleted("results", 0, false, 230);
  searchSelected("results", "page", 1);
  expect(record).not.toHaveBeenCalled();
  expect(withoutSearchURL({ url: "/search?q=private" })).toBeNull();
  expect(withoutSearchURL({ url: "/other?q=private" })).toBeNull();
  expect(withoutSearchURL({ url: "/shaolin" })).toEqual({ url: "/shaolin" });
});
test("one activation and one committed render emit only coarse allowlisted fields", () => {
  process.env.NEXT_PUBLIC_ANALYTICS_ENABLED = "1";
  const record = jest.fn();
  setAnalyticsRecorder(record);
  render(
    <StrictMode>
      <section>
        <SearchMeasurement
          completion
          total={12}
          elapsed={45}
          partial={false}
          offset={15}
        />
        <div data-result-key="private" data-result-type="secret">
          <a href="#private">Personal name</a>
        </div>
      </section>
    </StrictMode>,
  );
  fireEvent.click(screen.getByRole("link"), { detail: 0 });
  searchCompleted("suggestions", 0, true, 700);
  expect(record.mock.calls.map((c) => c[0])).toEqual([
    {
      name: "search.completed",
      props: {
        surface: "results",
        outcome: "complete",
        count: "6-15",
        latency: "under100",
      },
    },
    {
      name: "search.selected",
      props: { surface: "results", type: "other", rank: "16+" },
    },
    {
      name: "search.completed",
      props: {
        surface: "suggestions",
        count: "zero",
        outcome: "partial",
        latency: "500-1499",
      },
    },
  ]);
});
