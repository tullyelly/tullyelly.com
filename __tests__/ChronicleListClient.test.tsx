import ProfileChronicles from "@/components/identity/ProfileChronicles";
import CratesDirectory from "@/components/theabbott/CratesDirectory";
import { fireEvent, render, screen } from "@testing-library/react";
import ChronicleListClient, {
  EmbeddedChronicles,
  type ChronicleListRow,
} from "@/app/shaolin/_components/ChronicleListClient";
import { ALTER_EGO_OPTIONS } from "@/lib/alterEgo";

const rows: ChronicleListRow[] = Array.from({ length: 12 }, (_, index) => ({
  slug: `chronicle-${index + 1}`,
  url: `/shaolin/chronicle-${index + 1}`,
  title: `Chronicle ${index + 1}`,
  summary: index === 4 ? "A uniquely searchable summary" : "Archive entry",
  date: `2026-08-${String(index + 1).padStart(2, "0")}`,
  alterEgo: index % 2 === 0 ? "mark2" : "cardattack",
  tags:
    index === 4
      ? ["first", "second", "third", "hidden-search-tag"]
      : [index % 2 === 0 ? "builds" : "cards"],
  infinityStone: index === 4,
}));

function renderList(initialAlterEgo: "" | "mark2" | "cardattack" = "") {
  return render(
    <ChronicleListClient
      rows={rows}
      alterEgos={ALTER_EGO_OPTIONS}
      initialAlterEgo={initialAlterEgo}
    />,
  );
}

describe("ChronicleListClient", () => {
  it("uses the initial alter ego filter and can clear it", () => {
    window.history.replaceState(null, "", "/shaolin?alterEgo=cardattack");
    renderList("cardattack");

    expect(screen.getByText("6 matching chronicles")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(screen.getByText("12 matching chronicles")).toBeInTheDocument();
  });

  it("searches all row data, including tags hidden by the visual tag limit", () => {
    renderList();

    expect(
      screen.queryByRole("combobox", { name: "Filter chronicles by tag" }),
    ).not.toBeInTheDocument();
    fireEvent.change(
      screen.getByRole("searchbox", { name: "Search chronicles" }),
      {
        target: { value: "hidden-search-tag" },
      },
    );

    expect(screen.getByText("1 matching chronicle")).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Chronicle 5" })).toHaveLength(
      1,
    );
  });

  it("paginates and resets to page one when a filter changes", () => {
    renderList();

    fireEvent.click(screen.getByRole("button", { name: "Next page" }));
    expect(screen.getByText("Page 2 of 2 • 12 total")).toBeInTheDocument();

    fireEvent.change(
      screen.getByRole("combobox", { name: "Filter chronicles by alter ego" }),
      { target: { value: "mark2" } },
    );

    expect(screen.getByText("Page 1 of 1 • 6 total")).toBeInTheDocument();
  });

  it("accepts canonical tag display names without changing archive links", () => {
    render(
      <ChronicleListClient
        rows={rows.slice(0, 1)}
        alterEgos={ALTER_EGO_OPTIONS}
        tagDisplayNames={{ builds: "Build Journal" }}
      />,
    );

    const links = screen.getAllByRole("link", { name: "#Build Journal" });
    expect(links).toHaveLength(1);
    for (const link of links) {
      expect(link).toHaveAttribute(
        "href",
        "/shaolin/tags/builds?returnTo=%2Fshaolin",
      );
    }
  });
});

beforeEach(() => {
  window.history.replaceState(null, "", "/");
});

it.each(["/shaolin", "/shaolin/tags/cards"])(
  "links the first matching passage separately on the responsive list at %s",
  (directoryHref) => {
    window.history.replaceState(
      null,
      "",
      directoryHref + "?alterEgo=cardattack",
    );
    render(
      <ChronicleListClient
        directoryHref={directoryHref}
        rows={[
          {
            ...rows[0],
            personas: ["mark2", "mark2", "cardattack", "cardattack"],
          },
        ]}
        alterEgos={ALTER_EGO_OPTIONS}
        initialAlterEgo="cardattack"
      />,
    );
    expect(screen.getByText("1 matching chronicle")).toBeInTheDocument();
    const links = screen.getAllByRole("link", { name: /Jump to cardattack/ });
    expect(links).toHaveLength(1);
    for (const link of links)
      expect(link.getAttribute("href")).toBe(
        "/shaolin/chronicle-1?returnTo=" +
          encodeURIComponent(directoryHref + "?alterEgo=cardattack") +
          "#release-section-3",
      );
  },
);

it("keeps an explicit primary and a legacy post without inventing section links from tags", () => {
  window.history.replaceState(null, "", "/shaolin?alterEgo=mark2");
  render(
    <ChronicleListClient
      rows={[
        { ...rows[0], personas: ["cardattack"] },
        rows[2],
        { ...rows[1], tags: ["mark2"] },
      ]}
      alterEgos={ALTER_EGO_OPTIONS}
      initialAlterEgo="mark2"
    />,
  );
  expect(screen.getByText("2 matching chronicles")).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: /Jump to/ })).toBeNull();
});

it("expands and collapses inline without losing focus", () => {
  renderList();
  const toggle = screen.getByRole("button", { name: "Show 1 more tags" });
  toggle.focus();
  fireEvent.click(toggle);
  expect(
    screen.getByRole("link", { name: "#hidden-search-tag" }),
  ).toBeVisible();
  fireEvent.click(toggle);
  expect(toggle).toHaveFocus();
  expect(toggle).toHaveAttribute("aria-expanded", "false");
});

it("puts Giannis first on i got next, including an equivalent alias", async () => {
  const { chronicleRow } = await import("@/lib/chronicle-row");
  const post = JSON.parse(
    (await import("node:fs")).readFileSync(
      ".contentlayer/generated/Post/chronicles__i-got-next.mdx.json",
      "utf8",
    ),
  ) as import("contentlayer/generated").Post;
  expect(post.tags).toContain("freak");
  const row = chronicleRow(
    { ...post, tags: [...(post.tags ?? []), "alias"] },
    new Map([["alias", "freak"]]),
    "freak",
  );
  expect(row.tags.filter((t) => t === "freak")).toHaveLength(1);
  render(
    <ChronicleListClient
      rows={[row]}
      alterEgos={ALTER_EGO_OPTIONS}
      directoryHref="/shaolin/tags/freak"
      tagDisplayNames={{ freak: "Giannis" }}
    />,
  );
  expect(screen.getAllByRole("link")[1]).toHaveTextContent("#Giannis");
});
it("isolates lists, clamps stale pages and preserves host fields", () => {
  window.history.replaceState(
    null,
    "",
    "/artist?page=4&q=jazz&sort=oldest&pageSize=25&a.page=99#records",
  );
  render(
    <>
      <EmbeddedChronicles rows={rows} id="a" />
      <EmbeddedChronicles rows={rows} id="b" />
    </>,
  );
  expect(screen.getByText("Page 2 of 2 • 12 total")).toBeVisible();
  fireEvent.change(screen.getAllByRole("searchbox")[0], {
    target: { value: "absent" },
  });
  expect(screen.getByText("No chronicles match these filters.")).toBeVisible();
  expect(location.search).toBe(
    "?page=4&q=jazz&sort=oldest&pageSize=25&a.q=absent",
  );
  fireEvent.click(screen.getAllByText("Reset Chronicles")[0]);
  expect(location.hash).toBe("#records");
  expect(screen.getAllByText("Page 1 of 2 • 12 total")).toHaveLength(2);
});

it("keeps real Crates controls and deep Chronicle state independent in both directions", () => {
  window.history.replaceState(
    null,
    "",
    "/theabbott/homies/doom?q=music&sort=title&page=2&pageSize=50&category=video&returnTo=%2Ftheabbott%2Fcrates&chronicles.page=2#identity-chronicles",
  );
  render(
    <>
      <CratesDirectory appearances={[]} artistNames={{}} />
      <EmbeddedChronicles rows={rows} />
    </>,
  );
  fireEvent.change(screen.getByLabelText("Sort music"), {
    target: { value: "oldest" },
  });
  expect(screen.getByText("Page 2 of 2 • 12 total")).toBeVisible();
  fireEvent.change(screen.getByLabelText("Search Chronicles"), {
    target: { value: "unique" },
  });
  expect(screen.getByText("1 matching Chronicle")).toBeVisible();
  expect(Object.fromEntries(new URLSearchParams(location.search))).toEqual({
    q: "music",
    sort: "oldest",
    pageSize: "50",
    category: "video",
    returnTo: "/theabbott/crates",
    "chronicles.q": "unique",
  });
  expect(location.hash).toBe("#identity-chronicles");
});
it("distinguishes missing data from an empty list", () => {
  const view = render(<EmbeddedChronicles rows={null} />);
  expect(screen.getByText("Chronicles are unavailable.")).toBeVisible();
  view.rerender(<EmbeddedChronicles rows={[]} />);
  expect(screen.getByText("No related Chronicles yet.")).toBeVisible();
});

it("selects only the named story, preserving unrelated controls through clear and popstate", () => {
  window.history.replaceState(
    null,
    "",
    "/profile?sort=name&chronicles.scope=affiliated&chronicles.page=2#stories",
  );
  render(
    <ProfileChronicles
      posts={rows.map((row, i) => ({
        ...row,
        searchTerms: row.tags,
        reasons: [],
        direct: i === 0,
        affiliated: i !== 0,
      }))}
      tag="freak"
      displayNames={[
        {
          displayName: "our boi",
          count: 2,
          chronicleCount: 1,
          slugs: ["chronicle-1"],
        },
      ]}
    />,
  );
  fireEvent.click(screen.getByText("our boi"));
  expect(screen.getByText("1 matching Chronicle")).toBeVisible();
  expect(location.search).toBe("?sort=name&chronicles.name=our+boi");
  const saved = location.href;
  fireEvent.click(screen.getByText(/Clear name/));
  expect(location.search).toBe("?sort=name");
  window.history.replaceState(null, "", saved);
  fireEvent(window, new PopStateEvent("popstate"));
  expect(screen.getByText(/Clear name/)).toBeVisible();
  expect(location.hash).toBe("#stories");
});
