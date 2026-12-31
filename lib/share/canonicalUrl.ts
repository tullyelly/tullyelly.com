import { SHARE_ORIGIN } from "./production";

// Automatic metadata describes the route, regardless of the current view.
export function canonicalUrl(slug: string): string {
  const path = slug
    .split(/[?#]/, 1)[0]
    .trim()
    .replace(/^\/+|\/+$/g, "");
  return new URL(`${SHARE_ORIGIN}/${path}`).href;
}
