import { productionShareUrl } from "@/lib/share/production";
import { getOptimusImageMetadata } from "@/lib/images/optimus-image-metadata";

// Call only with artwork explicitly selected for public sharing.
export function approvedArtwork(src: string, alt: string) {
  if (!alt.trim() || /[?#]/.test(src)) return;
  const dimensions = getOptimusImageMetadata(src);
  const url = productionShareUrl(src);
  if (dimensions && url) return { url, alt, ...dimensions };
}
