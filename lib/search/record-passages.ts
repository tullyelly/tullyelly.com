import type { Post } from "contentlayer/generated";
import { extractReviewSectionsWithOffsets } from "@/lib/review-content";
import { REVIEW_TYPE_CONFIG } from "@/lib/review-types";
import { extractTournamentSectionsWithOffsets } from "@/lib/volleyball-tournaments";
import { sourceOrdinal } from "@/lib/chronicle-passages";
import type { SiteSearchDocument } from "./site-search";

// Only cache immutable published source coordinates. Rejoin with the
// request's eligible summaries before attaching any public labels.
type Reference = { href: string; offset: number };
const coordinates = new WeakMap<Post, Reference[]>();
export function references(post: Post) {
  const known = coordinates.get(post);
  if (known) return known;
  const raw = post.body?.raw ?? "";
  const result: Reference[] = [];
  if (raw.includes("review"))
    for (const r of extractReviewSectionsWithOffsets(raw))
      result.push({
        href:
          REVIEW_TYPE_CONFIG[r.reviewType].collectionPath +
          "/" +
          encodeURIComponent(r.externalId),
        offset: r.offset,
      });
  if (raw.includes("tournamentId"))
    for (const t of extractTournamentSectionsWithOffsets(raw))
      result.push({
        href:
          "/unclejimmy/squad/volleyball/" + encodeURIComponent(t.tournamentId),
        offset: t.offset,
      });
  coordinates.set(post, result);
  return result;
}
export function attachRecordPassages(
  stories: SiteSearchDocument[],
  posts: readonly Post[],
  records: SiteSearchDocument[],
) {
  const byPath = new Map(records.map((r) => [r.href, r]));
  const byUrl = new Map(stories.map((s) => [s.href, s]));
  for (const post of posts) {
    if (post.draft) continue;
    const story = byUrl.get(post.url);
    if (!story?.source) continue;
    const addedLabels = [];
    for (const block of story.source.search ?? []) {
      if (!block.recordPath) continue;
      const record = byPath.get(block.recordPath);
      if (!record) continue;
      const labels =
        record.category === "Trade" ? record.keywords.slice(1) : [record.title];
      for (const text of labels)
        if (text && text !== block.text)
          addedLabels.push({ text, ordinal: block.ordinal, reference: true });
    }
    if (addedLabels.length)
      story.source = {
        ...story.source,
        search: [...(story.source.search ?? []), ...addedLabels],
      };
    for (const { href, offset } of references(post)) {
      const match = byPath.get(href);
      if (!match) continue;
      const ordinal = sourceOrdinal(story.source, offset);
      const added = [match.title, ...match.keywords]
        .filter(Boolean)
        .map((text) => ({ text, ordinal, reference: true }));
      story.source = {
        ...story.source,
        search: [...(story.source.search ?? []), ...added],
      };
    }
  }
}
