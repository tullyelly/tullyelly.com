import { canonicalUrl } from "@/lib/share/canonicalUrl";
import { SHARE_ORIGIN, productionShareUrl } from "@/lib/share/production";

export { canonicalUrl as canonicalFor };

// Preserve authored destinations, including intentional query strings.
export function authoredCanonical(value: string) {
  return value
    .replace(/^https?:\/\/(?:www\.)?tullyelly\.com(?=\/|$|[?#])/i, SHARE_ORIGIN)
    .replace(/^\/(?!\/)/, SHARE_ORIGIN + "/");
}

export function chronicleUrl(slug: string) {
  if (!slug || slug === "tags" || /[/\\]/.test(slug)) return null;
  return productionShareUrl(`/shaolin/${encodeURIComponent(slug)}`);
}

export function clampDescription(desc: string, min = 40, max = 180): string {
  if (desc.length < min) return desc;
  if (desc.length > max) return desc.slice(0, max - 1) + "...";
  return desc;
}
