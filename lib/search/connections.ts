import "server-only";
import { listIdentityGroups, listGroupMembers } from "@/lib/identity-server";
import {
  listCollectionInspirations,
  listCollectionsInspiredBy,
} from "@/lib/collection-motivations";
import type { SearchIdentity } from "./identities";
import type { SiteSearchDocument, SiteSearchResult } from "./site-search";
import { canonicalTagSlug, type TagAliasIndex } from "@/lib/tag-aliases";

// One hop only. No traversal through an unverified intermediary or a sibling.
export async function connectedStories(
  subject: SearchIdentity,
  candidates: SearchIdentity[],
  stories: SiteSearchDocument[],
  aliases: TagAliasIndex,
  direct: Set<string>,
) {
  const [groups, members, inspirations, collections] = await Promise.all([
    listIdentityGroups(subject.slug),
    listGroupMembers(subject.slug),
    listCollectionInspirations(subject.slug),
    listCollectionsInspiredBy(subject.slug),
  ]);
  const visible = new Map(
    candidates
      .filter((c) => c.archive && c.slug !== subject.slug)
      .map((c) => [c.slug, c]),
  );
  const reasons = new Map<string, Set<string>>();
  function add(slug: string, label: string, detail = "") {
    const item = visible.get(slug);
    if (!item) return;
    const values = reasons.get(slug) ?? new Set<string>();
    values.add(label + " " + item.name + detail);
    reasons.set(slug, values);
  }
  for (const group of groups) add(group.slug, "Via", " · member of this group");
  for (const member of members)
    add(member.slug, "Via", " · member of " + subject.name);
  for (const m of inspirations)
    add(
      m.person.slug,
      "Inspired by",
      " · " + m.reasons.map((r) => r.explanation).join(" · "),
    );
  for (const m of collections)
    add(
      m.subject.slug,
      "Collection inspired by " + subject.name + " ·",
      " · " + m.reasons.map((r) => r.explanation).join(" · "),
    );
  const related = new Map<string, SiteSearchResult>();
  for (const story of stories) {
    if (direct.has(story.href)) continue;
    const tags = new Set(story.tags?.map((t) => canonicalTagSlug(t, aliases)));
    if (tags.has(subject.slug)) continue;
    const evidence = [...tags].flatMap((t) => [...(reasons.get(t) ?? [])]);
    if (!evidence.length) continue;
    const { source, ...doc } = story;
    void source;
    related.set(doc.href, {
      ...doc,
      related: true,
      id: doc.href,
      score: 0,
      reason: evidence.join(" · "),
    });
  }
  return [...related.values()];
}
