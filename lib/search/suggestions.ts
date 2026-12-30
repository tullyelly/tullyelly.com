import type { SearchIdentity } from "./identities";
import type { SiteSearchResult } from "./site-search";
import { normalize } from "./matching";

export type Suggestion = {
  href: string;
  title: string;
  detail?: string;
  group: string;
  archive?: string;
  action?: "Profile" | "Tagged stories";
  priority: number;
};

// Stable sort retains the engine's tie order. A second identity action costs no extra row.
export function shortlist<T extends Suggestion>(rows: T[]) {
  const seen = new Set<string>();
  const selected: T[] = [];
  for (const row of [...rows].sort((a, b) => b.priority - a.priority)) {
    if (seen.has(row.href)) continue;
    seen.add(row.href);
    if (row.archive) seen.add(row.archive);
    selected.push(row);
    if (selected.length === 6) break;
  }
  return selected;
}

export function suggest(
  query: string,
  identities: SearchIdentity[],
  results: SiteSearchResult[],
) {
  const needle = normalize(query);
  const rows: Suggestion[] = [];
  for (const { profile, archive, name, context, terms } of identities) {
    const href = profile ?? archive;
    if (!href) continue;
    const exact = [name, ...terms].some((t) => normalize(t) === needle);
    rows.push({
      title: name,
      detail: context,
      group: "People and groups",
      href,
      ...(profile && archive && profile !== archive ? { archive } : {}),
      action: profile ? "Profile" : "Tagged stories",
      priority: exact ? 180 : normalize(name).startsWith(needle) ? 155 : 85,
    });
  }
  for (const { type, title, href, category, reason, score } of results) {
    if (type === "page") continue;
    const release = category === "Release";
    const story = type === "chronicle";
    // A release mentioned in passing should not fill the list ahead of passages.
    if (release && score < 80) continue;
    rows.push({
      title,
      href,
      detail: story ? reason : category,
      group: story ? "Chronicles" : release ? "Releases" : "Records",
      priority: story && reason === "Passage" ? Math.max(score, 75) : score,
    });
  }
  return shortlist(rows);
}
