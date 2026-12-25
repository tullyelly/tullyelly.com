import { readFileSync } from "node:fs";
import { join } from "node:path";
import { render, screen, within } from "@testing-library/react";
import type { Post } from "contentlayer/generated";
import LostPage from "@/app/unclejimmy/lost/page";
import Chronicles from "@/app/unclejimmy/lost/Chronicles";
import {
  chronicleSlugs,
  selectExcerpts,
} from "@/app/unclejimmy/lost/chronicle-excerpts";

jest.mock("contentlayer/generated", () => ({ allPosts: mockSources }));
const mockSources = chronicleSlugs.map(
  (slug) =>
    JSON.parse(
      readFileSync(
        join(
          process.cwd(),
          ".contentlayer/generated/Post",
          `chronicles__${slug}.mdx.json`,
        ),
        "utf8",
      ),
    ) as Post,
);
const entries = selectExcerpts([...mockSources].reverse());

describe("lost in the Chronicles", () => {
  it("selects only the requested reading on the server", async () => {
    const { container, rerender } = render(
      await LostPage({
        searchParams: Promise.resolve({ thread: "chronicles" }),
      }),
    );
    expect(container.querySelectorAll("h2[id^=chronicle-]")).toHaveLength(12);
    expect(
      container.querySelector("#unwrapping,[data-script],iframe"),
    ).toBeNull();
    rerender(
      await LostPage({
        searchParams: Promise.resolve({ thread: ["photos", "play"] }),
      }),
    );
    expect(container.querySelector("#unwrapping")).toBeInTheDocument();
    expect(container.querySelectorAll("h2[id^=act-]")).toHaveLength(7);
    expect(container.querySelector("h2[id^=chronicle-]")).toBeNull();
  });
  it("links the twelve published titles in Chicago calendar order", () => {
    render(<Chronicles entries={entries} />);
    const articles = screen.getAllByRole("article");
    expect(
      articles.map((article) => {
        const link = within(article)
          .getByRole("heading", { level: 2 })
          .querySelector("a")!;
        expect(link).toHaveAttribute(
          "href",
          "/shaolin/" +
            article.getAttribute("aria-labelledby")!.slice("chronicle-".length),
        );
        expect(within(article).getByText("excerpt")).toBeVisible();
        return [
          article.querySelector("header time")!.getAttribute("datetime"),
          link.textContent,
        ];
      }),
    ).toEqual([
      ["2025-12-02", "mama's big ones"],
      ["2025-12-03", "lulu found it"],
      ["2025-12-26", "bonnibel"],
      ["2025-12-27", "water"],
      ["2026-02-16", "jeff meff"],
      ["2026-02-17", "blank canvas"],
      ["2026-03-06", "this is gay"],
      ["2026-03-09", "rip biggie smalls"],
      ["2026-05-19", "strange fruit"],
      ["2026-06-18", "lululemon"],
      ["2026-06-26", "hunter"],
      ["2026-12-12", "sturtevant"],
    ]);
    const bonnibel = screen.getByRole("article", { name: "bonnibel" });
    expect(bonnibel.querySelector("header time")).toHaveTextContent(
      "December 26, 2025",
    );
    expect(bonnibel.querySelector("figcaption time")).toHaveAttribute(
      "datetime",
      "2025-02-06",
    );
    expect(bonnibel.querySelector("figcaption time")).toHaveTextContent(
      "February 06, 2025",
    );
  });

  it("keeps the selected paragraphs, tangents and pictures inline", () => {
    const { container } = render(<Chronicles entries={entries} />);
    expect(entries.map((entry) => entry.blocks.length)).toEqual([
      1, 5, 3, 3, 4, 3, 6, 9, 2, 3, 3, 4,
    ]);
    const passages = [
      "One of these days I'll get around to documenting",
      "her album homogenic snapped me out",
      "one of my fondest memories of 2025",
      "She's the first one to actually get to take her painting home",
      "the cut of the local gas station jib",
      "offical jeff-meff page",
      "Random structure.",
      "the palette left over from my last painting project",
      "She has a PORTFOLIO, son.",
      "her normal 6am hour",
      "a massive emotional breakdown",
      "t-shirt I let her wear when she performed in Rent",
    ];
    screen.getAllByRole("article").forEach((article, index) => {
      expect(article).toHaveTextContent(passages[index]);
    });
    expect(container).toHaveTextContent("N+J");
    expect(screen.getByText("mr. meff")).toHaveAttribute(
      "data-person-tag",
      "jeff-meff",
    );
    expect(screen.getByRole("link", { name: "yesterday" })).toHaveAttribute(
      "href",
      "/shaolin/mamas-big-ones",
    );
    expect(container.querySelectorAll("img")).toHaveLength(8);
    expect(
      screen.getByRole("img", { name: "Rainbow key" }).children,
    ).toHaveLength(7);
    expect(
      [...container.querySelectorAll("figcaption")]
        .map((caption) => caption.textContent)
        .slice(1),
    ).toEqual(["Transformer", "Noahkopia", "Lululemon", "Rent Free"]);
    expect(
      container.querySelector(
        "iframe, video, audio, table, [data-script], [id^=reddit-]",
      ),
    ).toBeNull();
    expect(container).not.toHaveTextContent(
      /PersonTag|ReleaseSection|\]\(|<\/?[ib]>|\bTCDB\b|It's lost\./,
    );
  });

  it("uses only published, selected sources and follows edits to their original prose", () => {
    const promise = mockSources.find(({ slug }) => slug === "mamas-big-ones")!;
    const revision = {
      ...promise,
      body: {
        raw: promise.body.raw.replace(
          "series of paintings",
          "series of paintings (revised)",
        ),
      },
    };
    expect(selectExcerpts([revision])[0].blocks[0]).toContain("(revised)");
    expect(
      selectExcerpts([
        { ...promise, draft: true },
        { ...promise, slug: "unrelated" },
      ]),
    ).toEqual([]);
  });
});
