import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import ShareButton from "@/components/share/ShareButton";
import { Toaster } from "@/components/ui/toaster";
import { ToastProvider } from "@/components/ui/use-toast";
import { setAnalyticsRecorder } from "@/lib/analytics";

function renderShareButton(canonical?: string) {
  return render(
    <ToastProvider>
      <ShareButton
        path="/shaolin/Mixed%20Case"
        canonical={canonical}
        title="A Chronicle"
        description="A useful summary"
      />
      <Toaster />
    </ToastProvider>,
  );
}

function setNavigatorProperty(key: "share" | "clipboard", value: unknown) {
  Object.defineProperty(navigator, key, {
    configurable: true,
    value,
  });
}

describe("ShareButton", () => {
  const originalShare = navigator.share;
  const originalClipboard = navigator.clipboard;

  beforeEach(() => {
    document.head.innerHTML = "";
    setAnalyticsRecorder(null);
  });

  afterEach(() => {
    setNavigatorProperty("share", originalShare);
    setNavigatorProperty("clipboard", originalClipboard);
    setAnalyticsRecorder(null);
  });

  it("uses native sharing with the title, summary, and canonical URL", async () => {
    const share = jest.fn().mockResolvedValue(undefined);
    const record = jest.fn();
    setNavigatorProperty("share", share);
    setAnalyticsRecorder(record);
    renderShareButton(
      "https://tullyelly.com/shaolin/example?returnTo=x#private",
    );
    const button = screen.getByRole("button", { name: "Share this page" });
    expect(button).toHaveClass("bg-[var(--blue)]", "text-white");
    fireEvent.click(button);

    await waitFor(() =>
      expect(share).toHaveBeenCalledWith({
        title: "A Chronicle",
        text: "A useful summary",
        url: "https://www.tullyelly.com/shaolin/example",
      }),
    );
    expect(record).toHaveBeenCalledWith({ name: "share.native", props: {} });
  });

  it("copies the current URL and shows temporary copied feedback", async () => {
    const writeText = jest.fn().mockResolvedValue(undefined);
    setNavigatorProperty("share", undefined);
    setNavigatorProperty("clipboard", { writeText });

    renderShareButton();
    fireEvent.click(screen.getByRole("button", { name: "Share this page" }));

    await waitFor(() =>
      expect(writeText).toHaveBeenCalledWith(
        "https://www.tullyelly.com/shaolin/Mixed%20Case",
      ),
    );
    expect(
      await screen.findByRole("button", { name: "Link copied" }),
    ).toHaveTextContent("Copied");
    expect(screen.getByText("Link copied")).toBeVisible();
  });

  it("recovers a denied section copy without a native share or a false success", async () => {
    const share = jest.fn();
    setNavigatorProperty("share", share);
    setNavigatorProperty("clipboard", {
      writeText: jest.fn().mockRejectedValue(new Error("Denied")),
    });
    render(
      <ToastProvider>
        <ShareButton
          title="Copy section link"
          path="/shaolin/lost"
          sectionOrdinal={4}
        />
        <Toaster />
      </ToastProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Copy section link" }));
    expect(await screen.findByLabelText("Production link")).toHaveValue(
      "https://www.tullyelly.com/shaolin/lost#release-section-4",
    );
    expect(share).not.toHaveBeenCalled();
    expect(screen.queryByText("Link copied")).toBeNull();
  });

  it("treats cancellation as a normal outcome", async () => {
    const writeText = jest.fn();
    setNavigatorProperty(
      "share",
      jest.fn().mockRejectedValue(new DOMException("Cancelled", "AbortError")),
    );
    setNavigatorProperty("clipboard", { writeText });

    renderShareButton();
    fireEvent.click(screen.getByRole("button", { name: "Share this page" }));

    await waitFor(() => expect(navigator.share).toHaveBeenCalled());
    expect(writeText).not.toHaveBeenCalled();
    expect(
      screen.queryByText("Could not share this page"),
    ).not.toBeInTheDocument();
  });

  it("falls back to copying when native sharing fails", async () => {
    const writeText = jest.fn().mockResolvedValue(undefined);
    setNavigatorProperty(
      "share",
      jest.fn().mockRejectedValue(new Error("Nope")),
    );
    setNavigatorProperty("clipboard", { writeText });

    renderShareButton();
    fireEvent.click(screen.getByRole("button", { name: "Share this page" }));

    await waitFor(() =>
      expect(writeText).toHaveBeenCalledWith(
        "https://www.tullyelly.com/shaolin/Mixed%20Case",
      ),
    );
    expect(screen.getByRole("button", { name: "Link copied" })).toBeVisible();
  });

  it("reports a graceful error when neither sharing nor copying succeeds", async () => {
    setNavigatorProperty("share", undefined);
    setNavigatorProperty("clipboard", {
      writeText: jest.fn().mockRejectedValue(new Error("Denied")),
    });

    renderShareButton();
    fireEvent.click(screen.getByRole("button", { name: "Share this page" }));

    expect(await screen.findByText("Could not share this page")).toBeVisible();
    expect(screen.getByLabelText("Production link")).toHaveValue(
      "https://www.tullyelly.com/shaolin/Mixed%20Case",
    );
  });

  it("copies only the applied view at activation without logging the search", async () => {
    const original = location.href;
    const record = jest.fn();
    setAnalyticsRecorder(record);
    const writeText = jest.fn().mockResolvedValue(undefined);
    setNavigatorProperty("share", undefined);
    setNavigatorProperty("clipboard", { writeText });
    try {
      history.replaceState(null, "", "/shaolin?q=earlier");
      render(
        <ToastProvider>
          <ShareButton
            title="Directory view"
            view={{ path: "/shaolin", total: 40 }}
          />
          <Toaster />
        </ToastProvider>,
      );
      history.replaceState(
        null,
        "",
        "/shaolin?q=later&sort=oldest&draft=private#secret",
      );
      fireEvent.click(screen.getByRole("button", { name: "Share this view" }));
      await screen.findByRole("button", { name: "Link copied" });
      expect(writeText).toHaveBeenCalledWith(
        "https://www.tullyelly.com" + "/shaolin?q=later&sort=oldest",
      );
      expect(record.mock.calls).toEqual([
        [{ name: "share.copy_link", props: {} }],
      ]);
    } finally {
      history.replaceState(null, "", original);
    }
  });
});

it.each([
  "//evil.test",
  "https://evil.test/shaolin/x",
  "/mark2/admin",
  "/%2e%2e/secret",
  "/shaolin/%2f",
  "/shaolin/%zz",
  "javascript:alert(1)",
])("does not offer an unsafe canonical %s", (canonical) => {
  renderShareButton(canonical);
  expect(screen.queryByRole("button", { name: "Share this page" })).toBeNull();
});
