"use client";
import { searchCompleted } from "@/lib/search/metrics";
import { useEffect, useState } from "react";

export type Suggestion = {
  href: string;
  title: string;
  detail?: string;
  group: string;
  archive?: string;
  action?: "Profile" | "Tagged stories";
};
type Suggestions = {
  items: Suggestion[];
  correction?: string;
  partial?: boolean;
};
export function useSearchSuggestions(query: string) {
  const [response, setResponse] = useState<
    (Suggestions & { query: string }) | null
  >(null);
  useEffect(() => {
    if (query.trim().length < 3 || query.length > 120) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const started = performance.now();
        const result = await fetch("/api/search/suggestions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(query),
          signal: controller.signal,
          cache: "no-store",
        });
        if (!result.ok) return;
        const data: Suggestions = await result.json();
        if (!controller.signal.aborted) {
          searchCompleted(
            "suggestions",
            data.items.length,
            !!data.partial,
            performance.now() - started,
          );
          setResponse({ ...data, query });
        }
      } catch {
        /* Local destinations and the full form remain usable. */
      }
    }, 180);
    return () => {
      clearTimeout(timer);
      controller.abort();
      setResponse(null);
    };
  }, [query]);
  return response?.query === query ? response : null;
}
