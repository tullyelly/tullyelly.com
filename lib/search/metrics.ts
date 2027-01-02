import { containsStonePath } from "@/lib/stone-privacy";
import { analytics } from "@/lib/analytics";

type Surface = "results" | "suggestions";
const bucket = (n: number) =>
  n === 0
    ? "zero"
    : n === 1
      ? "one"
      : n <= 5
        ? "2-5"
        : n <= 15
          ? "6-15"
          : "16+";
export function searchCompleted(
  surface: Surface,
  total: number,
  partial: boolean,
  elapsed: number,
) {
  if (
    !Number.isFinite(elapsed) ||
    elapsed < 0 ||
    !Number.isSafeInteger(total) ||
    total < 0
  )
    return;
  analytics.track("search.completed", {
    surface,
    outcome: partial ? "partial" : "complete",
    count: bucket(total),
    latency:
      elapsed < 100
        ? "under100"
        : elapsed < 500
          ? "100-499"
          : elapsed < 1500
            ? "500-1499"
            : "1500+",
  });
}
export function searchSelected(
  surface: Surface,
  kind: string | undefined,
  position: number,
) {
  if (!Number.isSafeInteger(position) || position < 1) return;
  const type =
    ["people", "chronicle", "record", "page"].find((value) => value === kind) ??
    "other";
  analytics.track("search.selected", { surface, type, rank: bucket(position) });
}

// Drop search views instead of relying on a provider to strip query strings.
export function withoutSearchURL<T extends { url: string }>(
  event: T,
): T | null {
  try {
    if (containsStonePath(event.url)) return null;
    const url = new URL(event.url, "https://tullyelly.com");
    if (/^\/search\/?$/.test(url.pathname) || url.searchParams.has("q"))
      return null;
    return event;
  } catch {
    return null;
  }
}
