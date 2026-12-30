import { ALTER_EGO_OPTIONS } from "@/lib/alterEgo";
import type { SiteSearchResult } from "./site-search";

function validDay(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    return false;
  const date = new Date(value + "T00:00:00Z");
  return (
    Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

export function refineSearch(
  results: SiteSearchResult[],
  params: { from?: string; to?: string; ego?: string; related?: string },
) {
  const represented = (r: SiteSearchResult) =>
    r.type === "chronicle" ? (r.personas ?? [r.persona]) : [];
  const personas = ALTER_EGO_OPTIONS.filter((ego) =>
    results.some((r) => represented(r).includes(ego)),
  );
  const dated = results.some((r) => validDay(r.date?.slice(0, 10)));
  const fields: Partial<Record<"from" | "to" | "ego", string>> = {};
  if (dated && validDay(params.from)) fields.from = params.from;
  if (dated && validDay(params.to)) fields.to = params.to;
  if (personas.some((p) => p === params.ego)) fields.ego = params.ego;
  const invalid =
    dated &&
    Boolean(
      (params.from && !fields.from) ||
      (params.to && !fields.to) ||
      (fields.from && fields.to && fields.from > fields.to),
    );
  const hits = results.filter((r) => {
    if (invalid || (params.related === "only" && !r.related)) return false;
    if (fields.ego && !represented(r).includes(fields.ego)) return false;
    if (!fields.from && !fields.to) return true;
    const day = r.date?.slice(0, 10);
    return (
      validDay(day) &&
      (!fields.from || day >= fields.from) &&
      (!fields.to || day <= fields.to)
    );
  });
  return { hits, fields, invalid, personas, dated };
}

const basis: Record<string, string> = {
  Trade: "Started",
  "Trade partner": "Latest trade",
  "LEGO set": "Latest session",
  "Card shop": "Latest visit",
  "Post office": "Latest visit",
  Volleyball: "Latest tournament",
  Release: "Released",
  Restaurant: "Latest review",
  "Antique shop": "Latest review",
  Game: "Latest review",
};
export function dateBasis(category?: string) {
  return basis[category ?? ""] ?? "Published";
}
