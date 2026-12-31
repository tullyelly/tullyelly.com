import { expectPageShare } from "../tests/utils/expectPageShare";
jest.mock("contentlayer/generated", () => ({ allPosts: [] }));
import { fireEvent, render, screen } from "@testing-library/react";

jest.mock("next/image", () => ({
  __esModule: true,
  default: (props: Record<string, unknown>) => {
    const React = require("react");
    return React.createElement("img", props);
  },
}));

jest.mock("@/lib/datetime", () => ({
  fmtDate: (value: string) => value,
}));

import SetCollectorDetailPage from "@/components/set-collector/SetCollectorDetailPage";
import SetCollectorLandingPage, {
  summarizeSets,
} from "@/components/set-collector/SetCollectorLandingPage";

describe("set collector pages", () => {
  it("renders the set collector landing page with top-line stats and row links", () => {
    render(
      <SetCollectorLandingPage
        rows={[
          {
            id: 12,
            setSlug: "1991-92-upper-deck",
            setName: "1991-92 Upper Deck",
            releaseYear: 1991,
            manufacturer: "Upper Deck",
            tcdbSetUrl:
              "https://www.tcdb.com/ViewSet.cfm/sid/2090/1991-92-Upper-Deck",
            completedSetPhotoPath:
              "/images/optimus/1991-92-upper-deck/hero.webp",
            categoryTag: "basketball",
            rating: 9.5,
            cardsOwned: 456,
            totalCards: 500,
            cardsMissing: 44,
            percentComplete: 91.2,
            tcdbTradeId: "960943",
            firstSnapshotDate: "2026-03-01",
            latestSnapshotDate: "2026-04-10",
            snapshotCount: 3,
          },
        ]}
      />,
    );

    expect(
      screen.getByRole("heading", { name: "Set Collector" }),
    ).toBeInTheDocument();
    expect(screen.getAllByText("Tracked Sets").length).toBeGreaterThan(0);
    expect(screen.getByText("1–10 away")).toBeInTheDocument();
    expect(screen.getAllByText("1991-92 Upper Deck").length).toBeGreaterThan(0);
    expect(screen.getAllByText("9.5/10").length).toBeGreaterThan(0);
    expect(screen.getAllByText("456 / 500").length).toBeGreaterThan(0);
    expect(
      screen.getAllByRole("link", { name: "1991-92 Upper Deck" })[0],
    ).toHaveAttribute("href", "/cardattack/set-collector/1991-92-upper-deck");
  });

  it("renders the set collector detail page with current progress and snapshot history", () => {
    render(
      <SetCollectorDetailPage
        setCollector={{
          id: 12,
          setSlug: "1991-92-upper-deck",
          setName: "1991-92 Upper Deck",
          releaseYear: 1991,
          manufacturer: "Upper Deck",
          tcdbSetUrl:
            "https://www.tcdb.com/ViewSet.cfm/sid/2090/1991-92-Upper-Deck",
          completedSetPhotoPath: "/images/optimus/1991-92-upper-deck/hero.webp",
          categoryTag: "basketball",
          rating: 9.5,
          cardsOwned: 456,
          totalCards: 500,
          cardsMissing: 44,
          percentComplete: 91.2,
          tcdbTradeId: "960943",
          firstSnapshotDate: "2026-03-01",
          latestSnapshotDate: "2026-04-10",
          snapshotCount: 3,
          latestSnapshot: {
            id: 102,
            setId: 12,
            snapshotDate: "2026-04-10",
            cardsOwned: 456,
            totalCards: 500,
            cardsMissing: 44,
            percentComplete: 91.2,
            tcdbTradeId: "960943",
          },
          snapshots: [
            {
              id: 101,
              setId: 12,
              snapshotDate: "2026-04-01",
              cardsOwned: 450,
              totalCards: 500,
              cardsMissing: 50,
              percentComplete: 90,
            },
            {
              id: 102,
              setId: 12,
              snapshotDate: "2026-04-10",
              cardsOwned: 456,
              totalCards: 500,
              cardsMissing: 44,
              percentComplete: 91.2,
              tcdbTradeId: "960943",
            },
          ],
        }}
      />,
    );

    expectPageShare("/cardattack/set-collector/1991-92-upper-deck");
    expect(
      screen.getByRole("link", { name: "← Back to Set Collector" }),
    ).toHaveAttribute("href", "/cardattack/set-collector");
    expect(screen.getAllByText("1991-92 Upper Deck").length).toBeGreaterThan(0);
    expect(screen.getAllByText("9.5/10").length).toBeGreaterThan(0);
    expect(screen.getByRole("img")).toHaveAttribute(
      "alt",
      "1991-92 Upper Deck completed set photo",
    );
    expect(screen.getByRole("link", { name: "Open Set" })).toHaveAttribute(
      "href",
      "https://www.tcdb.com/ViewSet.cfm/sid/2090/1991-92-Upper-Deck",
    );
    expect(screen.getByText("Snapshot History")).toBeInTheDocument();
    expect(screen.getAllByText("2026-04-10").length).toBeGreaterThan(0);
    expect(screen.getAllByText("456 / 500").length).toBeGreaterThan(0);
    expect(screen.getAllByRole("link", { name: "960943" })[0]).toHaveAttribute(
      "href",
      "/cardattack/tcdb-trades/960943",
    );
  });

  it("renders neutral fallbacks for unrated sets without a completed photo", () => {
    render(
      <SetCollectorDetailPage
        setCollector={{
          id: 21,
          setSlug: "1993-topps-finest",
          setName: "1993 Topps Finest",
          releaseYear: 1993,
          manufacturer: "Topps",
          tcdbSetUrl:
            "https://www.tcdb.com/ViewSet.cfm/sid/9999/1993-Topps-Finest",
          categoryTag: "baseball",
          totalCards: 199,
          cardsOwned: 120,
          cardsMissing: 79,
          percentComplete: 60.3,
          firstSnapshotDate: "2026-04-01",
          latestSnapshotDate: "2026-04-14",
          snapshotCount: 2,
          latestSnapshot: {
            id: 301,
            setId: 21,
            snapshotDate: "2026-04-14",
            cardsOwned: 120,
            totalCards: 199,
            cardsMissing: 79,
            percentComplete: 60.3,
          },
          snapshots: [
            {
              id: 301,
              setId: 21,
              snapshotDate: "2026-04-14",
              cardsOwned: 120,
              totalCards: 199,
              cardsMissing: 79,
              percentComplete: 60.3,
            },
          ],
        }}
      />,
    );

    expect(screen.getByText("Not rated")).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Completed Set Photo" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });
});

test("uses exact shortfalls even when progress rounds up", () => {
  const rows = [undefined, 0, 1, 5, 6, 10, 11].map((cardsMissing) => ({
    cardsMissing,
    percentComplete: 100,
  }));
  const summary = summarizeSets(rows);
  expect(summary).toMatchObject({ complete: 1, near: 4, unmeasured: 1 });
  expect(summary.items.map((b) => b.value)).toEqual([
    1, 0, 0, 0, 1, 1, 0, 0, 0, 1,
  ]);
  expect(summarizeSets([]).items).toEqual([]);
  expect(summarizeSets([{}]).items).toEqual([]);
  expect(summarizeSets([{ cardsMissing: 11 }]).items).toHaveLength(10);
});

test("selection previews globally and explicit shortfall clears only conflicting filters", () => {
  history.replaceState(
    null,
    "",
    "/cardattack/set-collector?q=Other&category=hockey&sort=year&page=3&pageSize=50",
  );
  const rows = [1, 6, 7].map((n) => ({
    id: n,
    setSlug: "set-" + n,
    setName: "Set " + n,
    categoryTag: "football",
    releaseYear: 2026,
    manufacturer: "Test",
    tcdbSetUrl: "https://www.tcdb.com",
    totalCards: 100,
    snapshotCount: 1,
    cardsMissing: n,
  }));
  render(<SetCollectorLandingPage rows={rows} />);
  fireEvent.click(screen.getByRole("button", { name: /5 cards 0 sets/ }));
  expect(screen.queryByText("View all matching sets")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /6 cards 1 set/ }));
  expect(location.search).toContain("page=3");
  fireEvent.click(screen.getByText("View all matching sets"));
  expect(location.search).toBe("?sort=year&pageSize=50&missing=6");
  expect(screen.getAllByRole("link", { name: "Set 6" })[0]).toHaveAttribute(
    "href",
    expect.stringContaining("missing%3D6"),
  );
  expect(screen.queryByText("Set 7")).toBeNull();
  fireEvent.click(
    screen.getByRole("button", { name: "Remove cards missing filter" }),
  );
  expect(screen.getAllByText("Set 7").length).toBeGreaterThan(0);
  history.replaceState(null, "", "/");
});
