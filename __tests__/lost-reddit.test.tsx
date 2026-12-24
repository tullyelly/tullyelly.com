import { act, fireEvent, render, screen } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import RedditThread from "@/app/unclejimmy/lost/RedditThread";
import { posts } from "@/app/unclejimmy/lost/RedditPost";
import RedditEmbed from "@/components/unclejimmy/RedditEmbed";

const origin = "https://embed.reddit.com";
const records = Object.values(posts);
function send(source: Window | null, payload: unknown, sender = origin) {
  act(() => {
    window.dispatchEvent(
      new MessageEvent("message", { source, origin: sender, data: payload }),
    );
  });
}
const size = (height: unknown) =>
  JSON.stringify({ type: "resize.embed", data: height });

describe("lost Reddit widgets", () => {
  it("serves the native posts before JavaScript, then mounts the six canonical widgets in Chicago order", () => {
    const markup = renderToStaticMarkup(<RedditThread />);
    expect(markup).not.toContain(origin);
    const { container } = render(<RedditThread />);
    const frames = [...container.querySelectorAll("iframe")];
    expect(frames).toHaveLength(6);
    expect(container.querySelector("script")).toBeNull();
    for (const [index, post] of records.entries()) {
      const frame = frames[index];
      expect(frame.title).toContain(post.title);
      const src = new URL(frame.src);
      expect(src.origin).toBe(origin);
      expect(src.pathname).toBe(new URL(post.href).pathname);
      expect(src.searchParams.get("showmedia")).toBe("true");
      expect(frame).toHaveAttribute(
        "sandbox",
        "allow-scripts allow-same-origin allow-popups",
      );
      expect(frame).toHaveAttribute("allow", "autoplay 'none'");
      fireEvent.load(frame);
      expect(frame).not.toBeVisible();
      expect(frame.tabIndex).toBe(-1);
      expect(screen.getByRole("link", { name: post.title })).toHaveAttribute(
        "href",
        post.href,
      );
      expect(screen.getByText(post.body.at(-1)!)).toBeVisible();
    }
    expect(
      [...container.querySelectorAll("li > div > time")].map((el) =>
        el.getAttribute("datetime"),
      ),
    ).toEqual(records.map((r) => r.datetime));
  });

  it("requires a real resize message from the corresponding widget, not a load or error event", () => {
    const { container } = render(<RedditThread />);
    const [first, second] = [...container.querySelectorAll("iframe")];
    fireEvent.error(first);
    send(window, size(500));
    send(first.contentWindow, size(500), "https://unrelated.example");
    for (const payload of [
      "not JSON",
      "null",
      JSON.stringify({ type: "unknown", data: 300 }),
      size("500px"),
      size([500]),
      size(-3),
      size(100000),
    ]) {
      send(first.contentWindow, payload);
    }
    expect(first).not.toBeVisible();
    send(second.contentWindow, size(480));
    expect(second).toBeVisible();
    expect(second).toHaveAttribute("height", "480");
    expect(second.tabIndex).toBe(0);
    expect(first).not.toBeVisible();
    expect(screen.getByText(posts.painter.body[0])).toBeVisible();
    const saved = screen.getByText(posts.xmas.body[2]);
    expect(saved).not.toBeVisible();
    const summary = saved.closest("details")!.querySelector("summary")!;
    expect(summary).toBeVisible();
    expect(summary).toHaveTextContent("saved post · Dec 24, 2026");
    fireEvent.click(summary);
    expect(saved).toBeVisible();
    send(second.contentWindow, size("525"));
    expect(second).toHaveAttribute("height", "525");
    expect(saved).toBeVisible();
  });

  it("keeps a focused snapshot open if a widget arrives late", () => {
    const { container } = render(<RedditThread />);
    const link = screen.getByRole("link", { name: posts.rtj.title });
    link.focus();
    const widget = container.querySelectorAll("iframe")[5];
    send(widget.contentWindow, size(450));
    expect(widget).toBeVisible();
    expect(link).toBeVisible();
    expect(link).toHaveFocus();
  });

  it("shares one listener with Fam, releases frames on unmount and ignores stale messages", () => {
    const add = jest.spyOn(window, "addEventListener");
    const remove = jest.spyOn(window, "removeEventListener");
    try {
      const family = render(
        <RedditEmbed
          subreddit="runthejewels"
          permalink={new URL(posts.rtj.href).pathname}
        />,
      );
      const existing = family.container.querySelector("iframe")!;
      const first = render(<RedditThread />);
      const stale = first.container.querySelector("iframe")!.contentWindow;
      for (const frame of first.container.querySelectorAll("iframe"))
        send(frame.contentWindow, size(420));
      expect(
        first.container.querySelectorAll("iframe[aria-hidden=false]"),
      ).toHaveLength(6);
      first.unmount();
      expect(document.querySelectorAll("iframe")).toHaveLength(1);
      send(existing.contentWindow, size(321));
      expect(existing).toBeVisible();
      const second = render(<RedditThread />);
      send(stale, size(700));
      expect(second.container.querySelector("iframe")).not.toBeVisible();
      expect(
        add.mock.calls.filter(([name]) => name === "message"),
      ).toHaveLength(1);
      second.unmount();
      family.unmount();
      expect(document.querySelector("iframe")).toBeNull();
      expect(
        remove.mock.calls.filter(([name]) => name === "message"),
      ).toHaveLength(1);
    } finally {
      add.mockRestore();
      remove.mockRestore();
    }
  });
});
