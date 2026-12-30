import { writingEvidence, type SearchIdentity } from "./identities";
import type { SiteSearchDocument, SiteSearchResult } from "./site-search";
import { normalize } from "./matching";
import { canonicalTagSlug, type TagAliasIndex } from "@/lib/tag-aliases";
import { passageHref } from "@/lib/chronicle-passages";

type Subject = {
  id: string;
  name: string;
  record?: boolean;
  uses?: Set<string>;
  label?: string;
};
type Part = { text: string; choices: Subject[] };

// Resolve longest complete labels first. A partial name must be a whole word.
export function subjectParts(
  query: string,
  identities: SearchIdentity[],
  records: SiteSearchDocument[],
) {
  const labels = new Map<string, Map<string, Subject>>();
  const words = normalize(query).split(" ");
  const vocabulary = new Set(words);
  function add(label: string, item: Subject) {
    const text = normalize(label);
    if (!text || !vocabulary.has(text.split(" ")[0])) return;
    const existing = labels.get(text) ?? new Map<string, Subject>();
    existing.set(item.id, item);
    labels.set(text, existing);
  }
  for (const i of identities) {
    if (!i.archive) continue;
    const item = { id: i.slug, name: i.name };
    for (const term of [i.name, ...i.terms]) {
      const uses = writingEvidence(i, term);
      add(term, uses ? { ...item, uses, label: normalize(term) } : item);
    }
  }
  const exact = new Set(labels.keys());
  for (const i of identities) {
    if (!i.archive) continue;
    for (const word of normalize(i.name).split(" "))
      if (!exact.has(word) && word.length >= 4 && !/^\d+$/.test(word))
        add(word, { id: i.slug, name: i.name });
  }
  for (const r of records) {
    if (r.category !== "Card set") continue;
    for (const term of [r.title, ...r.keywords.slice(0, 2)])
      add(term, { id: r.href, name: r.title, record: true });
  }
  const parts: Part[] = [];
  for (let start = 0; start < words.length;) {
    let end = words.length;
    while (end > start + 1 && !labels.has(words.slice(start, end).join(" ")))
      end--;
    const text = words.slice(start, end).join(" ");
    parts.push({ text, choices: [...(labels.get(text)?.values() ?? [])] });
    start = end;
  }
  return parts;
}

export function jointStories(
  parts: Part[],
  stories: SiteSearchDocument[],
  aliases: TagAliasIndex,
) {
  const subjects = new Map<string, Subject>();
  for (const part of parts) {
    if (part.choices.length !== 1) return;
    const item = part.choices[0];
    subjects.set(item.id, item);
  }
  const selected = [...subjects.values()];
  if (selected.length < 2 && parts.length < 2) return;
  const results: SiteSearchResult[] = [];
  for (const story of stories) {
    const source = story.source;
    const tags = new Set(story.tags?.map((t) => canonicalTagSlug(t, aliases)));
    const evidence = selected.map((s) =>
      s.record
        ? (source?.search
            ?.filter((b) => b.recordPath === s.id)
            .map((b) => b.ordinal) ?? [])
        : tags.has(s.id) &&
            (!s.uses || s.uses.has(story.href.split("/").at(-1) ?? ""))
          ? (
              source?.subjects
                ?.filter(
                  (m) =>
                    canonicalTagSlug(m.slug, aliases) === s.id &&
                    (!s.label || normalize(m.label ?? "") === s.label),
                )
                .map((m) => m.ordinal) ?? []
            ).concat(undefined)
          : [],
    );
    if (evidence.some((e) => !e.length)) continue;
    const common = [...new Set(evidence[0])].filter(
      (n): n is number =>
        !!n &&
        source?.sections[n - 1]?.ordinal === n &&
        evidence.every((e) => e.includes(n)),
    );
    const sections = common.length
      ? "Same section"
      : evidence.every((e) => e.some(Boolean))
        ? "Different sections"
        : "Same Chronicle";
    const { source: coordinates, ...doc } = story;
    results.push({
      ...doc,
      id: story.href,
      score: common.length ? 220 : 210,
      reason:
        sections +
        " · " +
        selected
          .map(
            (s) =>
              (s.record
                ? "Set "
                : s.label
                  ? "Written as " + s.label + " · "
                  : "Tagged ") + s.name,
          )
          .join(" · "),
      passages: common.map((n) => passageHref(story.href, n)),
    });
    void coordinates;
  }
  return { results, selected };
}
