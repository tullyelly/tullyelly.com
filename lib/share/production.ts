export const SHARE_ORIGIN = "https://www.tullyelly.com";

// Callers supply the resolved public route only after access and existence checks.
export function productionShareUrl(
  path: string,
  canonical?: string | null,
): string | null {
  if (!/^\/(?!\/)/.test(path) || /[?#]/.test(path)) return null;
  const target = canonical || path;
  if (!/^(?:https:\/\/(?:www\.)?tullyelly\.com)?\/(?!\/)/i.test(target))
    return null;
  const raw = target.split(/[?#]/, 1)[0].replace(/^https:\/\/[^/]+/i, "");
  if (/^\/(?:api|login|admin|drafts?|private|mark2\/admin)(?:\/|$)/i.test(raw))
    return null;
  try {
    for (const part of raw.split("/").slice(1)) {
      const decoded = decodeURIComponent(part);
      if (
        !decoded.trim() ||
        /[\/\\\p{Cc}]/u.test(decoded) ||
        /^\.{1,2}$/.test(decoded)
      )
        return null;
    }
    return new URL(raw, SHARE_ORIGIN).href;
  } catch {
    return null;
  }
}
