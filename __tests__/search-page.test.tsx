import { render, screen } from "@testing-library/react";

const mockSearchSite = jest.fn();

jest.mock("server-only", () => ({}));
jest.mock("@/lib/search/site-search", () => ({
  searchResults: (...args: unknown[]) => mockSearchSite(...args),
}));

import SearchPage from "@/app/search/page";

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
          title: "Clans",
          href: "/cardattack/clans",
          description: "CardAttack",
          keywords: [],
          score: 100,
        },
        {
          type: "chronicle",
          title: "Collecting Stories",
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
    expect(screen.getByText("Chronicle")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Clear search" })).toHaveClass(
      "!text-white",
      "!no-underline",
    );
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
