import { approvedArtwork } from "@/lib/seo/artwork";
jest.mock("server-only", () => ({}));
import { makeListGenerateMetadata } from "@/lib/seo/factories";
import { buildChronicleMetadata } from "@/lib/seo/chronicle-metadata";
import {
  SHARED_OPEN_GRAPH_FIELDS,
  SHARED_TWITTER_FIELDS,
  SITE_DESCRIPTION,
  SITE_TITLE,
  SITE_URL,
} from "@/lib/seo/constants";
import { buildMetadata } from "@/lib/seo/builders";
import { buildRootMetadata } from "@/lib/seo/root-metadata";

describe("shared social preview metadata", () => {
  it("uses the branded image and large Twitter card on the homepage", () => {
    const metadata = buildRootMetadata();

    expect(metadata.title).toBe(SITE_TITLE);
    expect(metadata.description).toBe(SITE_DESCRIPTION);
    expect(metadata.openGraph?.images).toEqual(SHARED_OPEN_GRAPH_FIELDS.images);
    expect(metadata.twitter).toMatchObject(SHARED_TWITTER_FIELDS);
    expect(metadata.metadataBase).toEqual(new URL(SITE_URL));
    expect(metadata.applicationName).toBe(SITE_TITLE);
    expect(metadata.appleWebApp).toEqual({
      capable: true,
      title: SITE_TITLE,
      statusBarStyle: "default",
    });
  });

  it("retains the fallback image for a normal route override", () => {
    const metadata = buildMetadata({
      title: "Cardattack vault",
      description: "A menu-driven route.",
      canonical: "https://tullyelly.com/cardattack",
    });

    expect(metadata.alternates?.canonical).toBe(
      "https://www.tullyelly.com/cardattack",
    );
    expect(metadata.openGraph).toMatchObject({
      title: "Cardattack vault",
      images: SHARED_OPEN_GRAPH_FIELDS.images,
    });
    expect(metadata.twitter).toMatchObject({
      card: "summary_large_image",
      images: SHARED_TWITTER_FIELDS.images,
    });
  });

  it("keeps Chronicle title, summary, and canonical with a branded card", () => {
    const metadata = buildChronicleMetadata({
      title: "A Chronicle",
      summary: "Its own summary.",
      canonical: "https://example.com/original",
    });

    expect(metadata).toMatchObject({
      title: "A Chronicle",
      description: "Its own summary.",
      alternates: { canonical: "https://example.com/original" },
      openGraph: {
        title: "A Chronicle",
        description: "Its own summary.",
        images: [
          expect.objectContaining({
            url: expect.stringContaining(
              "https://www.tullyelly.com/social-image?",
            ),
            width: 1200,
            height: 630,
            alt: "Shaolin Chronicles: A Chronicle",
          }),
        ],
        url: "https://example.com/original",
      },
      twitter: {
        card: "summary_large_image",
        title: "A Chronicle",
        description: "Its own summary.",
        images: [
          expect.objectContaining({ alt: "Shaolin Chronicles: A Chronicle" }),
        ],
      },
    });
  });
});

describe("production canonicals", () => {
  it.each([
    "http://localhost:3000",
    "https://preview.vercel.app",
    "https://www.tullyelly.com",
  ])("keeps the homepage and Chronicle stable on %s", (host) => {
    jest.replaceProperty(process, "env", {
      ...process.env,
      NEXT_PUBLIC_SITE_URL: host,
    });
    try {
      jest.isolateModules(() => {
        const { canonicalFor, chronicleUrl } =
          jest.requireActual<typeof import("@/lib/seo/url")>("@/lib/seo/url");
        const { buildChronicleMetadata } = jest.requireActual<
          typeof import("@/lib/seo/chronicle-metadata")
        >("@/lib/seo/chronicle-metadata");
        const card = buildChronicleMetadata({
          title: "Story",
          summary: "Public",
          canonical: "/shaolin/story",
        });
        expect(card.openGraph?.url).toBe(
          "https://www.tullyelly.com/shaolin/story",
        );
        expect(card.twitter?.images).toEqual([
          expect.objectContaining({
            url: expect.stringMatching(
              /^https:\/\/www\.tullyelly\.com\/social-image\?/u,
            ),
          }),
        ]);
        expect(canonicalFor("")).toBe("https://www.tullyelly.com/");
        expect(canonicalFor("/")).toBe("https://www.tullyelly.com/");
        expect(canonicalFor("/Mixed%20Case?returnTo=private#section")).toBe(
          "https://www.tullyelly.com/Mixed%20Case",
        );
        expect(chronicleUrl("lost")).toBe(
          "https://www.tullyelly.com/shaolin/lost",
        );
      });
    } finally {
      jest.restoreAllMocks();
    }
  });
  it.each([
    "/cardattack/homies",
    "/cardattack/clans",
    "/mark2/shaolin-scrolls",
  ])("drops repeated and incidental parameters from %s", async (path) => {
    const generate = makeListGenerateMetadata({
      path,
      title: "directory",
      description: "list",
    });
    for (const params of [
      { q: "A&B", page: "2", filter: "x", returnTo: "private" },
      { q: ["one", "two"], page: ["3", "4"] },
    ]) {
      const metadata = await generate({
        searchParams: Promise.resolve(params),
      });
      expect(JSON.stringify(metadata)).not.toMatch(/private|A&B|one|two/);
      expect(metadata.alternates?.canonical).toBe(
        "https://www.tullyelly.com" + path,
      );
      expect(metadata.openGraph?.url).toEqual(metadata.alternates?.canonical);
    }
  });
});

it.each([
  "/images/optimus/iron-man-hope.webp",
  "/images/optimus/100/add-delete.webp",
])("uses only approved logical artwork with real dimensions for %s", (src) => {
  const ogImage = approvedArtwork(src, "Approved fixture");
  expect(ogImage).toMatchObject({
    url: "https://www.tullyelly.com" + src,
    width: expect.any(Number),
    height: expect.any(Number),
  });
  const meta = buildChronicleMetadata({
    title: "Story",
    summary: "Public",
    ogImage,
  });
  expect(meta.openGraph?.images).toEqual([ogImage]);
  expect(meta.twitter?.images).toEqual([
    { url: ogImage?.url, alt: "Approved fixture" },
  ]);
});
it("falls back without leaking storage or splitting Unicode titles", () => {
  for (const src of [
    "/images/optimus/absent.webp",
    "https://private.invalid/key",
    "/images/optimus/iron-man-hope.webp?secret",
  ]) {
    const title = "Café & Zürich! ".repeat(8);
    const meta = buildChronicleMetadata({
      title,
      summary: "Story",
      ogImage: approvedArtwork(src, "fixture"),
    });
    expect(meta.openGraph?.title).toBe(title);
    expect(JSON.stringify(meta)).not.toMatch(/secret|private|absent/);
    expect(meta.openGraph?.images).toEqual([
      expect.objectContaining({ alt: expect.stringMatching(/…$/) }),
    ]);
  }
  expect(
    buildChronicleMetadata({ title: "中", summary: "Story" }).openGraph?.images,
  ).toEqual(SHARED_OPEN_GRAPH_FIELDS.images);
});
