"use client";
import { useEffect, useRef } from "react";
import { searchCompleted, searchSelected } from "@/lib/search/metrics";

export default function SearchMeasurement({
  total,
  partial,
  elapsed,
  offset,
  completion,
}: {
  total: number;
  partial: boolean;
  elapsed: number;
  offset: number;
  completion: boolean;
}) {
  const marker = useRef<HTMLSpanElement>(null);
  const recorded = useRef(false);
  useEffect(() => {
    if (completion && !recorded.current) {
      recorded.current = true;
      searchCompleted("results", total, partial, elapsed);
    }
    const container = marker.current?.parentElement;
    if (!container) return;
    function choose(event: MouseEvent) {
      const target = event.target;
      if (!(target instanceof Element) || !target.closest("a")) return;
      const row = target.closest<HTMLElement>("[data-result-key]");
      if (!row || !container) return;
      const position = Array.from(
        container.querySelectorAll("[data-result-key]"),
      ).indexOf(row);
      if (position >= 0)
        searchSelected(
          "results",
          row.dataset.resultType,
          offset + position + 1,
        );
    }
    container.addEventListener("click", choose);
    return () => container.removeEventListener("click", choose);
  }, [completion, total, partial, elapsed, offset]);
  return <span hidden ref={marker} />;
}
