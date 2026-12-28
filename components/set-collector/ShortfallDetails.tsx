"use client";
import { useContext } from "react";
import { ExpandedOverview } from "@/components/charts/OverviewSelection";
import { navigateDirectory } from "@/components/directory/useDirectoryField";
import { saveVisit } from "@/components/nav/visit";
import * as Dialog from "@ui/dialog";
import { setShortfalls } from "@/lib/directory-state";

export default function ShortfallDetails({
  missing,
  count,
}: {
  missing: string;
  count: number;
}) {
  const expanded = useContext(ExpandedOverview);
  function showMatches() {
    if (!setShortfalls.includes(missing)) return;
    const params = new URLSearchParams(location.search);
    for (const key of ["page", "category", "q"]) params.delete(key);
    params.set("missing", missing);
    navigateDirectory(params.toString(), false);
    saveVisit("sets-missing", missing);
    requestAnimationFrame(() => {
      const controls = document.querySelector<HTMLElement>(
        '[data-directory-controls][aria-label="Set Collector controls"]',
      );
      controls?.focus({ preventScroll: true });
      controls?.scrollIntoView?.({ block: "center" });
    });
  }
  const button = (
    <button
      type="button"
      className="link-blue min-h-11 text-left font-semibold"
      onClick={showMatches}
    >
      View all matching sets
    </button>
  );
  return (
    <>
      <div>
        <strong>
          {count} {count === 1 ? "set needs" : "sets need"}
        </strong>{" "}
        exactly {missing} {missing === "1" ? "card" : "cards"}.
      </div>
      {count > 0 &&
        (expanded ? <Dialog.Close asChild>{button}</Dialog.Close> : button)}
    </>
  );
}
