import { normalize } from "@/lib/search/matching";
import type { SiteSearchDocument } from "@/lib/search/site-search";
import type { PublicDetail } from "./reader";

export const directories = {
  "Card set": "/cardattack/set-collector",
  Trade: "/cardattack/tcdb-trades",
  "LEGO set": "/unclejimmy/bricks",
  "Card shop": "/cardattack/lcs",
  "Post office": "/cardattack/usps",
  Restaurant: "/unclejimmy/table-schema",
  "Antique shop": "/unclejimmy/golden-age",
  Game: "/unclejimmy/call-a-save-point",
  "Music appearance": "/theabbott/crates",
};
export type Filters = Partial<
  Record<
    | "q"
    | "category"
    | "from"
    | "to"
    | "reviewer"
    | "location"
    | "criterion"
    | "verdict"
    | "rating"
    | "page",
    string
  >
>;
export type Reference = { href: string; title: string; date: string };
export function explore(
  records: SiteSearchDocument[],
  links: Map<string, Reference[]>,
  details: PublicDetail[],
  filters: Filters,
) {
  const byPath = new Map(details.map((d) => [d.href, d]));
  const inRange = (date?: string | null) =>
    !(filters.from || filters.to) ||
    (!!date &&
      (!filters.from || date >= filters.from) &&
      (!filters.to || date.slice(0, 10) <= filters.to));
  const query = normalize(filters.q ?? "");
  const reviewing = !!(
    filters.reviewer ||
    filters.criterion ||
    filters.verdict ||
    filters.rating
  );
  const occurrences = new Map<string, number>();
  const rows = records
    .flatMap((record) => {
      const category = record.category ?? "";
      if (
        !Object.hasOwn(directories, category) ||
        (filters.category && category !== filters.category)
      )
        return [];
      const item = byPath.get(record.href);
      const location =
        item?.location ??
        (category === "Card shop"
          ? record.description
          : category === "Post office"
            ? record.title
            : "");
      if (
        filters.location &&
        !normalize(location).includes(normalize(filters.location))
      )
        return [];
      if (
        query &&
        !normalize(
          [record.title, location, ...record.keywords].join(" "),
        ).includes(query)
      )
        return [];
      const history = (item?.history ?? []).filter(
        (h) =>
          inRange(h.on) &&
          (!filters.reviewer || h.reviewer === filters.reviewer) &&
          (!filters.rating ||
            (h.score !== undefined &&
              Number(h.score) >= Number(filters.rating))) &&
          (filters.criterion
            ? h.answers.some(
                (a) =>
                  a.criterion === filters.criterion &&
                  a.value !== "unknown" &&
                  (!filters.verdict || a.value === filters.verdict),
              )
            : !filters.verdict || h.verdict === filters.verdict),
      );
      const stories = links.get(record.href) ?? [];
      if (
        reviewing
          ? !history.length
          : !history.length &&
            !inRange(record.date) &&
            !item?.entries.some((e) => inRange(e.on)) &&
            !stories.some((s) => inRange(s.date))
      )
        return [];
      const key = JSON.stringify([
        category,
        record.href,
        record.title,
        record.date,
      ]);
      const occurrence = (occurrences.get(key) ?? 0) + 1;
      occurrences.set(key, occurrence);
      return [
        { record, category, history, stories, resultKey: key + occurrence },
      ];
    })
    .sort(
      (a, b) =>
        (b.record.date ?? "").localeCompare(a.record.date ?? "") ||
        a.record.title.localeCompare(b.record.title, "en") ||
        a.record.href.localeCompare(b.record.href),
    );
  const pages = Math.max(1, Math.ceil(rows.length / 20));
  const page = Math.max(
    1,
    Math.min(pages, Math.floor(Number(filters.page)) || 1),
  );
  return {
    page,
    pages,
    total: rows.length,
    results: rows.slice((page - 1) * 20, page * 20),
  };
}
