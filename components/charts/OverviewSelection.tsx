"use client";
import { createContext, useContext, type ReactNode } from "react";
import { useVisit } from "@/components/nav/visit";

export type OverviewSelection = {
  visitKey: string;
  items: ReadonlyArray<{ id: string; details: ReactNode }>;
};
export const OverviewContext = createContext<OverviewSelection | undefined>(
  undefined,
);
export const ExpandedOverview = createContext(false);

export function OverviewDetails() {
  const selection = useContext(OverviewContext);
  const id = useVisit(selection?.visitKey);
  const item =
    selection?.items.find((item) => item.id === id) ?? selection?.items[0];
  if (!item) return null;
  return (
    <div
      data-overview-details=""
      aria-live="polite"
      aria-atomic="true"
      className="min-w-0 text-sm leading-snug wrap-anywhere tabular-nums"
    >
      {item.details}
    </div>
  );
}
