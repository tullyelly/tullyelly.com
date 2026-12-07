import { act, render, screen, waitFor } from "@testing-library/react";
import { CommentsSection } from "@/components/chronicles/CommentsSection";
jest.mock("@/components/auth/SignInGate", () => ({ SignInGate: () => null }));
const originalFetch = global.fetch;
afterEach(() => {
  global.fetch = originalFetch;
  window.history.replaceState(null, "", "/");
  jest.restoreAllMocks();
});
test("delayed comments navigate to an older email target exactly once", async () => {
  window.history.replaceState(null, "", "/#comment-old");
  const scroll = jest.fn();
  Element.prototype.scrollIntoView = scroll;
  let resolve!: (value: unknown) => void;
  global.fetch = jest.fn(
    () =>
      new Promise((r) => {
        resolve = r;
      }),
  ) as jest.Mock;
  render(<CommentsSection postSlug="test" />);
  expect(scroll).not.toHaveBeenCalled();
  await act(async () =>
    resolve({
      ok: true,
      json: async () =>
        ["new", "old"].map((id) => ({
          id,
          body: `body ${id}`,
          user_name: "Reader",
          created_at: "2026-12-06T12:00:00Z",
        })),
    }),
  );
  await screen.findByText("body old");
  await waitFor(() => expect(scroll).toHaveBeenCalledTimes(1));
  expect(scroll.mock.instances[0]).toHaveAttribute("id", "comment-old");
  act(() => window.dispatchEvent(new Event("hashchange")));
  expect(scroll).toHaveBeenCalledTimes(1);
});
test.each(["", "#comments", "#comment-missing"])(
  "ordinary or missing target %s keeps the thread usable",
  async (hash) => {
    window.history.replaceState(null, "", `/${hash}`);
    const scroll = jest.fn();
    Element.prototype.scrollIntoView = scroll;
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => [
        {
          id: "one",
          body: "visible comment",
          user_name: "Reader",
          created_at: "2026-12-06",
        },
      ],
    });
    render(<CommentsSection postSlug="test" />);
    await screen.findByText("visible comment");
    expect(scroll).not.toHaveBeenCalled();
    expect(document.getElementById("comments")).toBeInTheDocument();
  },
);
