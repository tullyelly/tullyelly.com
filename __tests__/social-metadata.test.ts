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

  it("keeps Chronicle title, summary, and canonical with the fallback image", () => {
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
        images: SHARED_OPEN_GRAPH_FIELDS.images,
      },
      twitter: {
        card: "summary_large_image",
        title: "A Chronicle",
        description: "Its own summary.",
        images: SHARED_TWITTER_FIELDS.images,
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
      getTitle: (q) => q || "directory",
      getDescription: () => "list",
    });
    for (const params of [
      { q: "A&B", page: "2", filter: "x", returnTo: "private" },
      { q: ["one", "two"], page: ["3", "4"] },
    ]) {
      expect(
        (await generate({ searchParams: Promise.resolve(params) })).alternates
          ?.canonical,
      ).toBe("https://www.tullyelly.com" + path);
    }
  });
});
