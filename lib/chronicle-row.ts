import type { Post } from "contentlayer/generated";
import type { Passages } from "@/lib/chronicle-passages";
import type { AlterEgo } from "@/lib/alterEgo";
import {
  canonicalTagSlugs,
  equivalentTagSlugs,
  type TagAliasIndex,
} from "@/lib/tag-aliases";
export function chronicleRow(
  post: Post,
  aliases: TagAliasIndex,
  match?: string,
) {
  const tags = canonicalTagSlugs(post.tags ?? [], aliases);
  return {
    slug: post.slug,
    url: post.url,
    title: post.title,
    summary: post.summary ?? "",
    date: post.date,
    alterEgo: post.resolvedAlterEgo as AlterEgo,
    personas: (post.passages as Passages | undefined)?.sections.map(
      (s) => s.persona,
    ),
    tags:
      match && tags.includes(match)
        ? [match, ...tags.filter((t) => t !== match)]
        : tags,
    searchTerms: (post.tags ?? []).flatMap((tag) =>
      equivalentTagSlugs(tag, aliases),
    ),
    infinityStone: post.infinityStone,
  };
}
