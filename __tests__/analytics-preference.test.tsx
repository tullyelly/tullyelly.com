import { fireEvent, render, screen } from "@testing-library/react";
import { Analytics } from "@vercel/analytics/next";
import { AnalyticsPreference } from "@/components/analytics/AnalyticsPreference";
import PrivateAnalytics from "@/components/navigation/PrivateAnalytics";
import { analytics, setAnalyticsRecorder } from "@/lib/analytics";

jest.mock("@vercel/analytics/next", () => ({ Analytics: jest.fn(() => null) }));

afterEach(() => {
  jest.restoreAllMocks();
  localStorage.clear();
  setAnalyticsRecorder(null);
});

test("filters at send time, including direct entry before the switch mounts", () => {
  const send = jest.fn();
  setAnalyticsRecorder(send);
  const page = render(<PrivateAnalytics />);
  const visit = (url: string) => {
    const { beforeSend } = jest.mocked(Analytics).mock.calls.at(-1)![0];
    const event = beforeSend!({ type: "pageview", url });
    if (event) send(event);
  };
  visit("/stats");
  analytics.track("share.native");
  expect(send).toHaveBeenCalledTimes(2);
  send.mockClear();
  const control = render(<AnalyticsPreference />);
  const toggle = () => fireEvent.click(screen.getByRole("switch"));
  toggle();
  expect(screen.getByRole("switch")).toBeChecked();
  visit("/next");
  analytics.track("share.native");
  control.unmount();
  page.unmount();
  render(<PrivateAnalytics />);
  visit("/direct");
  render(<AnalyticsPreference />);
  expect(screen.getByRole("switch")).toBeChecked();
  toggle();
  for (const url of ["/search", "/search/", "/stats?q=x"]) visit(url);
  expect(send).not.toHaveBeenCalled();
  visit("/again");
  analytics.track("share.native");
  expect(send).toHaveBeenCalledTimes(2);
});

test("invalid storage defaults to collection and blocked writes show failure", () => {
  localStorage.setItem("te_analytics_excluded_v1", "invalid");
  render(<AnalyticsPreference />);
  const toggle = screen.getByRole("switch");
  expect(toggle).not.toBeChecked();
  jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw Error();
  });
  fireEvent.click(toggle);
  expect(toggle).not.toBeChecked();
  expect(screen.getByRole("alert")).toHaveTextContent("could not save");
  jest.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
    throw Error();
  });
  const send = jest.fn();
  setAnalyticsRecorder(send);
  analytics.track("share.native");
  expect(send).toHaveBeenCalledTimes(1);
});
