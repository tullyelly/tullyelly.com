import { fireEvent, render, screen } from "@testing-library/react";

const mockSearchSite = jest.fn();

jest.mock("server-only", () => ({}));
jest.mock("@/lib/search/site-search", () => ({
  searchResults: (...args: unknown[]) => mockSearchSite(...args),
}));

import SearchPage, { generateMetadata } from "@/app/search/page";

describe("Search page", () => {
  it("renders Page and Chronicle result types", async () => {
    mockSearchSite.mockResolvedValue({
      identities: [
        {
          slug: "freak",
          name: "Giannis",
          context: "CardAttack",
          profile: "/cardattack/homies/freak",
        },
      ],
      results: [
        {
          type: "page",
          id: "/cardattack/clans",
          title: "Clans",
          href: "/cardattack/clans",
          description: "CardAttack",
          keywords: [],
          score: 100,
        },
        {
          type: "chronicle",
          id: "/shaolin/collecting-stories",
          title: "Collecting Stories",
          infinityStone: true,
          href: "/shaolin/collecting-stories",
          description: "Notes from collecting.",
          keywords: ["cards"],
          score: 70,
        },
      ],
    });

    render(
      await SearchPage({
        searchParams: Promise.resolve({ q: "collect" }),
      }),
    );

    expect(
      screen.getByRole("link", { name: /Profile for Giannis/ }),
    ).toBeVisible();
    expect(screen.getByText("Clans")).toBeInTheDocument();
    expect(screen.getByText("Collecting Stories")).toBeInTheDocument();
    expect(screen.getByText("Page")).toBeInTheDocument();
    expect(screen.getByLabelText("Infinity Stone")).toBeVisible();
    expect(screen.getByText("Chronicle")).toBeInTheDocument();
    const input = screen.getByRole("searchbox");
    expect(input).toHaveAttribute("placeholder", "Search…");
    fireEvent.click(screen.getByRole("button", { name: "Clear search" }));
    expect(input).toHaveFocus();
    expect(input).toHaveValue("");
    expect(screen.getByRole("search")).toHaveAttribute("method", "get");
    expect(mockSearchSite).toHaveBeenCalledWith("collect");
  });
});

test("links name their subject and distinguish unknown counts from zero", async () => {
  const subject = {
    slug: "freak",
    name: "Giannis",
    context: "CardAttack",
    profile: "/cardattack/homies/freak",
  };
  mockSearchSite.mockResolvedValue({
    results: [],
    identities: [
      { ...subject, archive: "/shaolin/tags/freak", count: 48 },
      {
        ...subject,
        slug: "other",
        name: "Other",
        profile: "/cardattack/homies/other",
        count: 0,
      },
      {
        ...subject,
        slug: "third",
        name: "Third",
        profile: "/cardattack/homies/third",
      },
    ],
  });
  render(await SearchPage({ searchParams: Promise.resolve({ q: "Giannis" }) }));
  expect(
    screen.getByRole("link", { name: /Profile for Giannis/ }),
  ).toHaveAttribute("href", subject.profile);
  expect(
    screen.getByRole("link", { name: /48 tagged Chronicles for Giannis/ }),
  ).toHaveAttribute("href", "/shaolin/tags/freak");
  expect(screen.getAllByText("No tagged Chronicles")).toHaveLength(1);
  expect(screen.queryByText(/No matches/)).toBeNull();
});

test("pages beyond thirty and clamps stale pages after filtering", async () => {
  mockSearchSite.mockResolvedValue({
    identities: [],
    results: Array.from({ length: 34 }, (_, i) => ({
      id: "/shaolin/" + i,
      title: "Story " + i,
      type: "chronicle",
      href: "/shaolin/" + i,
      description: "Remember this",
      passages: ["/shaolin/" + i + "#release-section-2"],
    })),
  });
  render(
    await SearchPage({
      searchParams: Promise.resolve({
        q: "remember",
        type: "chronicle",
        page: "99",
      }),
    }),
  );
  expect(screen.getAllByRole("listitem")).toHaveLength(4);
  expect(screen.getByRole("link", { name: "Story 33" })).toHaveAttribute(
    "href",
    "/shaolin/33",
  );
  expect(
    screen.getByRole("link", { name: /Jump to section 2 of Story 33/ }),
  ).toHaveAttribute("href", "/shaolin/33#release-section-2");
  expect(screen.getByRole("link", { name: "Previous" })).toHaveAttribute(
    "href",
    "/search?q=remember&type=chronicle&page=2",
  );
});

test("builds public navigation from validated search fields alone", async () => {
  mockSearchSite.mockResolvedValue({ identities: [], results: [] });
  const params = {
    q: "a & b",
    type: "bogus",
    page: "-1",
    order: "unknown",
    returnTo: "https://example.org",
  };
  render(await SearchPage({ searchParams: Promise.resolve(params) }));
  expect(screen.getByRole("link", { name: /^Chronicles/ })).toHaveAttribute(
    "href",
    "/search?q=a+%26+b&type=chronicle",
  );
  expect(screen.queryByText("Share this view")).toBeNull();
});

test("record totals and filtering keep two recordings from the same source", async () => {
  const href = "/shaolin/collecting-stories";
  mockSearchSite.mockResolvedValue({
    identities: [],
    partial: true,
    results: [
      {
        id: href,
        href,
        type: "chronicle",
        title: "Story",
        description: "Source",
      },
      ...["One", "Two"].map((title) => ({
        id: "song-" + title,
        href,
        type: "record",
        category: "Song",
        title,
        description: "Artist",
      })),
    ],
  });
  render(
    await SearchPage({
      searchParams: Promise.resolve({ q: "artist", type: "record" }),
    }),
  );
  expect(screen.getAllByText("Song")).toHaveLength(2);
  expect(screen.queryByText("Story")).toBeNull();
  expect(screen.getByRole("link", { name: /Records\s*2/ })).toHaveAttribute(
    "aria-current",
    "page",
  );
  expect(
    screen.getByText(/Counts include available matches only/),
  ).toBeVisible();
});

test("removing a refinement resets stale paging, retains date and drops unrelated input", async () => {
  mockSearchSite.mockResolvedValue({
    identities: [],
    results: [
      {
        type: "chronicle",
        id: "one",
        title: "Mixed",
        href: "/shaolin/story",
        date: "2026-01-01",
        personas: ["unclejimmy", "cardattack"],
        description: "Story",
        reason: "Match",
        keywords: [],
      },
    ],
  });
  render(
    await SearchPage({
      searchParams: Promise.resolve({
        q: "mixed",
        ego: "unclejimmy",
        from: "2026-01-01",
        page: "9",
      }),
    }),
  );
  expect(
    screen.getByRole("link", { name: "Remove alter ego unclejimmy" }),
  ).toHaveAttribute("href", "/search?q=mixed&from=2026-01-01");
  expect(screen.getByLabelText("Chronicle alter ego")).toHaveValue(
    "unclejimmy",
  );
});

it.each([{ q: "" }, { q: ["one", "two"] }, { q: "A&B / 中%23", page: "3" }])(
  "keeps search out of the index for %p",
  async (params) => {
    const metadata = await generateMetadata({
      searchParams: Promise.resolve(params),
    });
    expect(metadata.alternates?.canonical).toBe(
      "https://www.tullyelly.com/search",
    );
    expect(metadata.robots).toEqual({ index: false, follow: true });
    expect(metadata.openGraph).toMatchObject({
      url: "https://www.tullyelly.com/search",
      title: "Search | tullyelly",
      description: "Search across tullyelly pages and Chronicles.",
    });
    expect(metadata.twitter).toMatchObject({
      title: "Search | tullyelly",
      description: "Search across tullyelly pages and Chronicles.",
    });
    expect(JSON.stringify(metadata)).not.toMatch(/one|two|A&B|%23|中/);
  },
);
