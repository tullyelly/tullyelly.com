import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";

import HomieDirectory from "@/app/cardattack/homies/_components/HomieDirectory";
import type { HomieDirectoryRow } from "@/lib/data/homies";
import { getPersistentBanners } from "@/lib/persistent-banner";

const giannis: HomieDirectoryRow = {
  id: 34,
  name: "Giannis Antetokounmpo",
  tag_slug: "freak",
  drafted: 2013,
  updated_at: null,
  route_slug: "freak",
  card_count: 989,
  ranking: 1,
  ranking_at: "2026-07-25",
  difference: 1,
  rank_delta: 1,
  diff_delta: 1,
  trend_rank: "up",
  trend_overall: "up",
  diff_sign_changed: false,
};

describe("HomieDirectory desktop editing", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.history.replaceState(null, "", "/cardattack/homies");
  });

  it("keeps the roster total in search and shows matches inline only while filtering", async () => {
    render(
      <HomieDirectory
        initialRows={[
          giannis,
          {
            ...giannis,
            id: 2,
            name: "Other",
            route_slug: "other",
            tag_slug: "other",
          },
        ]}
        canUpdate={false}
      />,
    );
    const controls = within(
      screen.getByRole("group", { name: "Homie directory controls" }),
    );
    const input = controls.getByRole("searchbox", { name: "Search homies" });
    expect(input).toHaveAttribute("placeholder", "Search 2 homies");
    const count = controls.getByText("2 homies");
    expect(count).toHaveClass("sr-only");
    fireEvent.change(input, { target: { value: "Giannis" } });
    await waitFor(() => expect(count).toHaveTextContent("1 homie"));
    expect(count).not.toHaveClass("sr-only");
    expect(
      controls.getByRole("link", { name: "Search all tullyelly" }),
    ).toHaveAttribute("href", "/search?q=Giannis");
    fireEvent.change(input, { target: { value: "zzz" } });
    await waitFor(() => expect(count).toHaveTextContent("0 homies"));
    expect(
      controls.getByRole("link", { name: "Search all tullyelly" }),
    ).toHaveAttribute("href", "/search?q=zzz");
    fireEvent.click(controls.getByText("Clear filters"));
    await waitFor(() => expect(count).toHaveClass("sr-only"));
    expect(count).toHaveTextContent("2 homies");
    expect(
      controls.queryByRole("link", { name: "Search all tullyelly" }),
    ).toBeNull();
  });

  it("toggles a focused editing table with room for the full name", () => {
    render(<HomieDirectory initialRows={[giannis]} canUpdate />);

    const heading = screen.getByRole("heading", { name: "Homie Directory" });
    const headingHeader = heading.closest("header");
    expect(headingHeader).not.toBeNull();
    expect(
      within(headingHeader as HTMLElement).getByRole("button", {
        name: "Unlock Editing",
      }),
    ).toBeVisible();

    const table = screen.getByRole("table", {
      name: "Homie directory table",
    });
    expect(
      within(table).getByRole("columnheader", { name: "Cards" }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Unlock Editing" }));

    expect(
      within(table).queryByRole("columnheader", { name: "Cards" }),
    ).not.toBeInTheDocument();
    expect(
      within(table).queryByRole("columnheader", { name: "Rank" }),
    ).not.toBeInTheDocument();
    expect(
      within(table).queryByRole("columnheader", { name: "Trend" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("textbox", {
        name: "Name for Giannis Antetokounmpo",
      }),
    ).toHaveValue("Giannis Antetokounmpo");
    expect(table).toHaveClass("table-fixed");

    fireEvent.click(screen.getByRole("button", { name: "Lock Editing" }));

    expect(
      within(table).getByRole("columnheader", { name: "Cards" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("textbox", {
        name: "Name for Giannis Antetokounmpo",
      }),
    ).not.toBeInTheDocument();
  });

  it("keeps editing authorization on the heading action", () => {
    render(<HomieDirectory initialRows={[giannis]} canUpdate={false} />);

    expect(
      screen.queryByRole("button", { name: "Unlock Editing" }),
    ).not.toBeInTheDocument();
  });

  it("does not discard unsaved edits without confirmation", () => {
    const confirm = jest.spyOn(window, "confirm").mockReturnValue(false);
    render(<HomieDirectory initialRows={[giannis]} canUpdate />);

    fireEvent.click(screen.getByRole("button", { name: "Unlock Editing" }));
    fireEvent.change(
      screen.getByRole("textbox", {
        name: "Name for Giannis Antetokounmpo",
      }),
      { target: { value: "Giannis" } },
    );
    fireEvent.click(screen.getByRole("button", { name: "Lock Editing" }));

    expect(confirm).toHaveBeenCalledWith(
      "Discard all unsaved changes and lock editing?",
    );
    expect(
      screen.getByRole("textbox", {
        name: "Name for Giannis Antetokounmpo",
      }),
    ).toHaveValue("Giannis");

    confirm.mockRestore();
  });

  it("publishes successful saves to the persistent page queue", async () => {
    const fetchMock = jest.spyOn(global, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          id: giannis.id,
          name: "Giannis",
          tag_slug: giannis.tag_slug,
          drafted: giannis.drafted,
          updated_at: "2026-07-25T12:00:00.000Z",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    render(<HomieDirectory initialRows={[giannis]} canUpdate />);

    fireEvent.click(screen.getByRole("button", { name: "Unlock Editing" }));
    fireEvent.change(
      screen.getByRole("textbox", {
        name: "Name for Giannis Antetokounmpo",
      }),
      { target: { value: "Giannis" } },
    );
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(getPersistentBanners()).toEqual([
        expect.objectContaining({
          message: "Giannis was saved.",
          variant: "success",
        }),
      ]),
    );
    fetchMock.mockRestore();
  });

  it("publishes failures while preserving the edited value", async () => {
    const fetchMock = jest.spyOn(global, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ error: "HOMIE_UPDATE_FAILED" }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      }),
    );
    render(<HomieDirectory initialRows={[giannis]} canUpdate />);

    fireEvent.click(screen.getByRole("button", { name: "Unlock Editing" }));
    const nameInput = screen.getByRole("textbox", {
      name: "Name for Giannis Antetokounmpo",
    });
    fireEvent.change(nameInput, { target: { value: "Giannis" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(getPersistentBanners()).toEqual([
        expect.objectContaining({
          message: "The update failed. Try again.",
          variant: "error",
        }),
      ]),
    );
    expect(nameInput).toHaveValue("Giannis");
    fetchMock.mockRestore();
  });
});

describe("Homie browse state and safe update failures", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.history.replaceState(null, "", "/cardattack/homies");
  });
  it("restores aliases, clamps stale pages, and carries return context", () => {
    window.history.replaceState(
      null,
      "",
      "/cardattack/homies?q=greek&page=999&sort=name",
    );
    render(
      <HomieDirectory
        initialRows={[{ ...giannis, searchTerms: ["greek-freak"] }]}
        canUpdate={false}
      />,
    );
    expect(screen.getByRole("searchbox")).toHaveValue("greek");
    expect(
      screen.getAllByRole("link", { name: giannis.name })[0],
    ).toHaveAttribute("href", expect.stringContaining("returnTo="));
    expect(screen.getAllByText("Jul 25, 2026").length).toBeGreaterThan(0);
  });
  it.each([409, 403, 422])(
    "preserves edited input after mocked HTTP %s",
    async (status) => {
      const fetchMock = jest
        .spyOn(global, "fetch")
        .mockResolvedValue(
          new Response(
            JSON.stringify(
              status === 422
                ? { fieldErrors: { name: ["Name is required"] } }
                : {},
            ),
            { status, headers: { "Content-Type": "application/json" } },
          ),
        );
      render(<HomieDirectory initialRows={[giannis]} canUpdate />);
      fireEvent.click(screen.getByRole("button", { name: "Unlock Editing" }));
      const input = screen.getByRole("textbox", {
        name: `Name for ${giannis.name}`,
      });
      fireEvent.change(input, { target: { value: "Changed name" } });
      fireEvent.click(screen.getByRole("button", { name: "Save" }));
      await waitFor(() =>
        expect(getPersistentBanners()).toEqual([
          expect.objectContaining({ variant: "error" }),
        ]),
      );
      expect(input).toHaveValue("Changed name");
      expect(window.location.search).not.toContain("Changed");
      fetchMock.mockRestore();
    },
  );
});

test("snapshot date is labeled clearly on desktop and mobile and missing data stays unavailable", () => {
  window.history.replaceState(null, "", "/cardattack/homies");
  render(
    <HomieDirectory
      initialRows={[
        giannis,
        {
          ...giannis,
          id: 999,
          name: "No snapshot",
          route_slug: "no-snapshot",
          ranking_at: null,
        },
      ]}
      canUpdate={false}
    />,
  );
  const table = screen.getByRole("table", { name: "Homie directory table" });
  expect(
    within(table).getByRole("columnheader", { name: "Snapshot date" }),
  ).toBeInTheDocument();
  expect(within(table).getByText("Jul 25, 2026")).toBeInTheDocument();
  expect(within(table).getByText("Not available")).toBeInTheDocument();
  expect(screen.getAllByText("Snapshot date")).toHaveLength(3);
  expect(screen.getAllByText("Jul 25, 2026")).toHaveLength(2);
});

test("refreshed server rows replace stale missing snapshot dates", () => {
  window.history.replaceState(null, "", "/cardattack/homies");
  const { rerender } = render(
    <HomieDirectory
      initialRows={[{ ...giannis, ranking_at: null }]}
      canUpdate={false}
    />,
  );
  const table = screen.getByRole("table", { name: "Homie directory table" });
  expect(within(table).getByText("Not available")).toBeInTheDocument();
  rerender(
    <HomieDirectory
      initialRows={[{ ...giannis, ranking_at: "2026-10-29" }]}
      canUpdate={false}
    />,
  );
  expect(within(table).getByText("Oct 29, 2026")).toBeInTheDocument();
  expect(within(table).queryByText("Not available")).not.toBeInTheDocument();
});

test("refreshing server measurements preserves an unsaved name draft", () => {
  window.history.replaceState(null, "", "/cardattack/homies");
  const { rerender } = render(
    <HomieDirectory initialRows={[giannis]} canUpdate />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Unlock Editing" }));
  const input = screen.getByRole("textbox", {
    name: "Name for Giannis Antetokounmpo",
  });
  fireEvent.change(input, { target: { value: "Unsaved name" } });
  rerender(
    <HomieDirectory
      initialRows={[{ ...giannis, ranking_at: "2026-10-29" }]}
      canUpdate
    />,
  );
  expect(
    screen.getByRole("textbox", { name: "Name for Giannis Antetokounmpo" }),
  ).toHaveValue("Unsaved name");
});

it("clears Homies in one step preserving the previous search and page size", async () => {
  const source =
    "/cardattack/homies?q=Giannis&trend=up&sort=name&page=3&pageSize=25";
  history.replaceState(null, "", source);
  render(<HomieDirectory initialRows={[giannis]} canUpdate={false} />);
  const length = history.length;
  fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
  expect(location.search).toBe("?pageSize=25");
  expect(history.length).toBe(length + 1);
  history.back();
  await waitFor(() => expect(location.pathname + location.search).toBe(source));
  expect(
    document.querySelectorAll('[data-result-key="homie-34"]'),
  ).toHaveLength(2);
});
