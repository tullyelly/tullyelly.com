import { passageHref, type Passages } from "./chronicle-passages";
import { allPosts } from "contentlayer/generated";
import type { TaggedPost } from "@/lib/blog";
import type { TcdbTradePartnerContentTag } from "@/lib/tcdb-trade-partners-db";

export type RelatedTradePartnerChronicle = TaggedPost & {
  reasons: string[];
  jump?: { href: string; label: string };
};

export function getRelatedTradePartnerChronicles(
  tradeIds: readonly string[],
  contentTags: readonly TcdbTradePartnerContentTag[],
): RelatedTradePartnerChronicle[] {
  const tagReasons = new Map<string, Set<string>>();
  for (const tag of contentTags) {
    const reasons = tagReasons.get(tag.slug.toLowerCase()) ?? new Set<string>();
    reasons.add(
      tag.sourceType === "tag" && tag.tagType ? tag.tagType : tag.sourceType,
    );
    tagReasons.set(tag.slug.toLowerCase(), reasons);
  }

  return allPosts
    .filter((post) => !post.draft)
    .flatMap((post) => {
      const reasons = new Set<string>();
      const matches =
        (post.passages as Passages | undefined)?.sections.filter(
          (s) => s.trade && tradeIds.includes(s.trade),
        ) ?? [];
      if (matches.length) reasons.add("trade");
      for (const tag of post.tags ?? []) {
        for (const reason of tagReasons.get(tag.toLowerCase()) ?? [])
          reasons.add(reason);
      }
      return reasons.size === 0
        ? []
        : [
            {
              slug: post.slug,
              alterEgo: post.resolvedAlterEgo as import("./alterEgo").AlterEgo,
              infinityStone: post.infinityStone,
              jump:
                matches.length === 1
                  ? {
                      href: passageHref(post.url, matches[0].ordinal),
                      label:
                        "Section " +
                        matches[0].ordinal +
                        " · Trade #" +
                        matches[0].trade,
                    }
                  : undefined,
              title: post.title,
              summary: post.summary ?? "",
              date: post.date,
              url: passageHref(
                post.url,
                matches.length === 1 ? matches[0].ordinal : undefined,
              ),
              tags: (post.tags ?? []).map((tag) => tag.toLowerCase()),
              reasons: [...reasons],
            },
          ];
    })
    .sort(
      (a, b) =>
        new Date(b.date).getTime() - new Date(a.date).getTime() ||
        a.slug.localeCompare(b.slug),
    );
}
