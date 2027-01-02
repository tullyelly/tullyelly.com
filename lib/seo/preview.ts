import { SHARE_ORIGIN, productionShareUrl } from "@/lib/share/production";
import type { OgImageInput } from "./types";

// Keep next/og on its bundled font. Unsupported scripts retain full metadata.
export function canRenderTitle(label: string) {
  return /^[\x20-\x7e\u00a0-\u00ac\u00ae-\u0113\u0400-\u045f\u2013\u2014\u2018-\u201a\u201c-\u201e\u2022\u2026]+$/u.test(
    label,
  );
}
export const kinds = [
  "Shaolin Chronicles",
  "Homie",
  "Clan",
  "Set Collector",
  "Directory",
  "Search",
  "Tagged archive",
] as const;
export type PreviewKind = (typeof kinds)[number];

export function previewImage(
  kind: PreviewKind | undefined,
  title: string,
  art?: OgImageInput,
) {
  if (
    art &&
    art.url.startsWith(SHARE_ORIGIN + "/images/optimus/") &&
    productionShareUrl(new URL(art.url).pathname) === art.url &&
    art.alt.trim() &&
    art.width > 0 &&
    art.height > 0
  )
    return art;
  if (!kind) return;
  const name = title
    .replace(/ \| (?:Homie \| |Clan \| )?tullyelly$| \| Set Collector$/u, "")
    .trim()
    .normalize();
  if (!name) return;
  const letters = Array.from(name);
  const prefix = letters.slice(0, 67).join("");
  const label =
    letters.length > 68
      ? (prefix.lastIndexOf(" ") >= 48
          ? prefix.slice(0, prefix.lastIndexOf(" "))
          : prefix) + "…"
      : name;
  if (!canRenderTitle(label)) return;
  const url = new URL("/social-image", SHARE_ORIGIN);
  url.searchParams.set("kind", kind);
  url.searchParams.set("title", label);
  return {
    url: url.href,
    width: 1200,
    height: 630,
    type: "image/png",
    alt: kind + ": " + label,
  };
}
