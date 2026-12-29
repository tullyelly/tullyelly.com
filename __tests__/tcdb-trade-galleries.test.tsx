import { render, screen, within } from "@testing-library/react";
import type { ComponentProps, ComponentType } from "react";
import Feed from "@/app/cardattack/tcdb-trades/[tradeId]/_components/TcdbTradeTimelineSection";
import { ChronicleSectionMdxRenderer } from "@/components/chronicles/ChronicleSectionMdxRenderer";

jest.mock("server-only", () => ({}));
jest.mock("@/lib/mdx/compile", () => ({
  compileMdxToCode: async (source: string) => source,
}));
// The fixture supplies a single folder or photo to the actual MDX bindings.
jest.mock("@/components/mdx-renderer", () => ({
  MdxRenderer: ({
    code,
    components,
  }: {
    code: string;
    components: {
      FolderImageCarousel: ComponentType<{ folder?: string }>;
      img: ComponentType<{ src: string; alt: string }>;
    };
  }) =>
    code.endsWith(".webp") ? (
      <components.img src={code} alt="Sent" />
    ) : (
      <components.FolderImageCarousel folder={code || undefined} />
    ),
}));
jest.mock("@/components/media/FolderImageCarousel.server", () => ({
  __esModule: true,
  default: ({ folder }: { folder: string }) => (
    <span data-testid="gallery">{folder}</span>
  ),
}));
const buildGallery = jest.requireActual<
  typeof import("@/components/media/FolderImageCarousel.server")
>("@/components/media/FolderImageCarousel.server").default;

type Day = ComponentProps<typeof Feed>["days"][number];
function day(
  slug: string,
  mdx: string,
  side: Day["side"] = "archived",
  date = "2026-10-13",
  section = 1,
): Day {
  const url = `/shaolin/${slug}#release-section-${section}`;
  return {
    tradeDate: date,
    side,
    anchorId: side,
    sourcePosts: [{ slug, url, date, title: slug }],
    sections: [
      {
        kind: side === "received" ? "completed" : "original",
        postSlug: slug,
        postUrl: url,
        postDate: date,
        mdx,
      },
    ],
  };
}
async function feed(...days: Day[]) {
  return Feed({ days, emptyMessage: "", missingContentMessage: "" });
}

it.each<[string, string, string, number]>([
  ["madvillainy", "859536", "madvillainy/859536", 2],
  ["appleton-east", "1037386", "appleton-east/1037386", 2],
  ["brewer-szn", "1075988", "brewer-szn/1075988", 2],
  ["kaukauna", "1101063", "kaukauna/1101063", 2],
  ["rainy-dayz", "1050461", "rainy-dayz/1050461", 2],
  ["the-eye", "1085075", "the-eye/1085075", 3],
  ["trouble-mountain", "1101091", "trouble-mountain/1101091", 2],
  ["trouble-mountain", "901078", "trouble-mountain/901078", 2],
  ["bridges", "bridges/day", "bridges/day", 2],
  ["ghostbusters", "wax", "ghostbusters/wax", 3],
  ["i-got-next", "", "i-got-next", 6],
  ["madvillainy", "missing", "madvillainy/missing", 0],
])(
  "binds %s folder '%s' identically in the timeline and Chronicle",
  async (slug, code, expected, count) => {
    render(
      <>
        {await feed(day(slug, code))}
        <ChronicleSectionMdxRenderer
          code={code}
          chronicleSlug={slug}
          postDate="2026-10-13"
        />
      </>,
    );
    const [trade, source] = screen.getAllByTestId("gallery");
    expect(trade.textContent).toBe(expected);
    expect(trade.textContent).toBe(source.textContent);
    expect(trade.parentElement).toHaveClass("max-w-[30rem]");
    const gallery = await buildGallery({ folder: trade.textContent! });
    if (!count) {
      expect(gallery).toBeNull();
      return;
    }
    expect(gallery?.props.galleryKey).toBe(expected);
    expect(gallery?.props.slides).toHaveLength(count);
    if (/^\d+$/.test(code)) {
      expect(gallery?.props.label).toBe(code);
      expect(gallery?.props.slides).toMatchObject(
        Array.from({ length: count }, (_, i) => ({
          src: `/images/optimus/${expected}/${code}-${i}.webp`,
          alt: `${code} ${i}`,
        })),
      );
    }
  },
);

it("keeps the sent photo separate from the received gallery and source link", async () => {
  render(
    await feed(
      day("wu-tang-clans", "1037386.webp", "sent", "2026-05-31"),
      day("appleton-east", "1037386", "received", "2026-10-13", 3),
    ),
  );
  const sent = within(document.getElementById("sent")!);
  const received = within(document.getElementById("received")!);
  expect(sent.queryByTestId("gallery")).toBeNull();
  expect(
    decodeURIComponent(sent.getByAltText("Sent").getAttribute("src")!),
  ).toContain("/images/optimus/wu-tang-clans/1037386.webp");
  expect(received.getByTestId("gallery")).toHaveTextContent(
    "appleton-east/1037386",
  );
  expect(received.getByRole("link")).toHaveAttribute(
    "href",
    "/shaolin/appleton-east#release-section-3",
  );
});
it("rejects traversal in trade galleries", async () => {
  const timeline = await feed(day("madvillainy", "../other"));
  expect(() => render(timeline)).toThrow(/cannot traverse/);
});
