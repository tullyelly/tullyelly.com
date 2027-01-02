import { SHARE_ORIGIN } from "@/lib/share/production";
import type { Metadata } from "next";

export const SITE_NAME = "tullyelly.com";
export const SITE_TITLE = "tullyelly";
export const SITE_DESCRIPTION =
  "Experiments across shaolin, mark2, cardattack and friends.";
export const SITE_URL = SHARE_ORIGIN;

export const GREAT_LAKES_BLUE = "#0077C0";
export const CREAM_CITY_CREAM = "#EEE1C6";

export const DEFAULT_TWITTER_HANDLE = "@tullyelly"; // adjust if needed

export const SOCIAL_IMAGE_PATH = SHARE_ORIGIN + "/opengraph-image";
export const SOCIAL_IMAGE_ALT =
  "tullyelly; experiments across shaolin, mark2, cardattack and friends";

export const SHARED_OPEN_GRAPH_FIELDS = {
  images: [
    {
      url: SOCIAL_IMAGE_PATH,
      width: 1200,
      height: 630,
      alt: SOCIAL_IMAGE_ALT,
      type: "image/png",
    },
  ],
} satisfies Metadata["openGraph"];

export const SHARED_TWITTER_FIELDS = {
  card: "summary_large_image",
  site: DEFAULT_TWITTER_HANDLE,
  creator: DEFAULT_TWITTER_HANDLE,
  images: [{ url: SOCIAL_IMAGE_PATH, alt: SOCIAL_IMAGE_ALT }],
} satisfies Metadata["twitter"];
