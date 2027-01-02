import { previewImage } from "./preview";
import type { Metadata } from "next";
import {
  SHARED_OPEN_GRAPH_FIELDS,
  SHARED_TWITTER_FIELDS,
  SITE_NAME,
  SITE_DESCRIPTION,
  SITE_TITLE,
} from "./constants";
import { authoredCanonical, clampDescription } from "./url";
import type { SeoInput, PageFrontmatter } from "./types";

/** Build metadata with the site-wide preview image unless a route supplies one. */
export function buildMetadata(input: SeoInput): Metadata {
  const {
    title,
    description,
    canonical,
    type = "website",
    robots,
    preview,
    twitterCard,
    jsonld,
  } = input;

  const ogImage = previewImage(preview, title, input.ogImage);
  const desc = preview ? description : clampDescription(description);

  const destination = canonical ? authoredCanonical(canonical) : undefined;
  const metadata: Metadata = {
    title,
    description: desc,
    alternates: destination ? { canonical: destination } : undefined,
    openGraph: {
      ...SHARED_OPEN_GRAPH_FIELDS,
      url: destination,
      title,
      description: desc,
      type,
      siteName: SITE_NAME,
      images: ogImage ? [ogImage] : SHARED_OPEN_GRAPH_FIELDS.images,
    },
    twitter: {
      ...SHARED_TWITTER_FIELDS,
      card: twitterCard ?? "summary_large_image",
      title,
      description: desc,
      images: ogImage
        ? [{ url: ogImage.url, alt: ogImage.alt }]
        : SHARED_TWITTER_FIELDS.images,
    },
    robots: {
      index: robots?.index ?? true,
      follow: robots?.follow ?? true,
    },
    // Put JSON-LD via 'other' so we can inject it in the page component if desired.
    other: jsonld ? { __jsonld: JSON.stringify(jsonld) } : undefined,
  };

  return metadata;
}

/**
 * Convenience: from standardized blog frontmatter (no images yet).
 */
export function buildArticleMetadata(
  frontmatter: PageFrontmatter,
  canonical?: string,
): Metadata {
  if (frontmatter.published === false) return genericPreview();
  return buildMetadata({
    title: frontmatter.title,
    description: frontmatter.summary,
    canonical,
    type: "article",
  });
}

/** No record, URL, request or recipient input by design. */
export function genericPreview(): Metadata {
  return buildMetadata({
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    robots: { index: false, follow: false },
  });
}
