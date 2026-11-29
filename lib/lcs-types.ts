import { parseDateish } from "@/lib/datetime";

export type LcsSummary = {
  slug: string;
  name: string;
  city?: string;
  state?: string;
  rating: number;
  url?: string;
  firstVisitDate?: string;
  latestVisitDate?: string;
  visitCount: number;
};

export type LcsDay = {
  visitDate: string;
};

export function normalizeLcsDate(value: string): string {
  const normalized = typeof value === "string" ? value.trim() : "";
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(normalized)
    ? parseDateish(normalized)
    : null;
  if (!parsed || parsed.toISOString().slice(0, 10) !== normalized) {
    throw new Error(
      "ReleaseSection: lcsDate must be a valid calendar date in YYYY-MM-DD form.",
    );
  }
  return normalized;
}

export function normalizeLcsSlug(value: string | number): string {
  const normalized = String(value)
    .trim()
    .toLowerCase()
    .replace(/^\/+/g, "")
    .replace(/\/+$/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+/g, "")
    .replace(/-+$/g, "");

  if (!normalized) {
    throw new Error("LCS lookup: slug must be a non-empty string.");
  }

  return normalized;
}
