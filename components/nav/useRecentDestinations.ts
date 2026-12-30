import * as React from "react";
import { publicDestinations } from "@/lib/menu/shortcuts";
import type { FlatLink } from "@/lib/menu.flatten";
import type { NavItem } from "@/types/nav";
import {
  readRecent,
  RECENTS_UPDATED_EVENT,
  RECENT_STORAGE_KEY,
} from "@/lib/menu.recents";

export function useRecentDestinations(tree: NavItem[], open = true) {
  const byHref = React.useMemo(() => publicDestinations(tree), [tree]);
  const [recentItems, setRecentItems] = React.useState<
    ReturnType<typeof readRecent>
  >([]);
  React.useEffect(() => {
    if (!open) return;
    const refresh = () => setRecentItems(readRecent());
    const changed = (event: StorageEvent) => {
      if (!event.key || event.key === RECENT_STORAGE_KEY) refresh();
    };
    refresh();
    window.addEventListener(RECENTS_UPDATED_EVENT, refresh);
    window.addEventListener("storage", changed);
    return () => {
      window.removeEventListener(RECENTS_UPDATED_EVENT, refresh);
      window.removeEventListener("storage", changed);
      setRecentItems([]);
    };
  }, [open]);
  const [stories, setStories] = React.useState<Map<string, FlatLink>>(
    () => new Map(),
  );
  React.useEffect(() => {
    if (!open) return;
    const paths = recentItems
      .map((item) => item.href)
      .filter(
        (path) => /^\/shaolin\/[a-z0-9-]+$/.test(path) && !byHref.has(path),
      );
    if (!paths.length) return;
    const controller = new AbortController();
    async function validate() {
      try {
        const response = await fetch("/api/search/recents", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(paths),
          signal: controller.signal,
          cache: "no-store",
        });
        if (!response.ok) return;
        const data: { title: string; href: string }[] = await response.json();
        const verified = new Map<string, FlatLink>();
        for (const { title, href } of data)
          if (paths.includes(href))
            verified.set(href, {
              id: "story:" + href,
              kind: "link",
              label: title,
              href,
              featured: false,
              pathLabels: ["Chronicle", title],
              keywords: [],
            });
        if (!controller.signal.aborted) setStories(verified);
      } catch {
        /* Menu recents still work offline. */
      }
    }
    void validate();
    return () => {
      controller.abort();
      setStories(new Map());
    };
  }, [byHref, open, recentItems]);

  return recentItems.flatMap(
    ({ href }) => byHref.get(href) ?? stories.get(href) ?? [],
  );
}
