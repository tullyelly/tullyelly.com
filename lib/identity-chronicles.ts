import "server-only";
import { getTaggedPostsForTags, type TaggedPost } from "@/lib/blog";
import { getTagAliasSnapshot } from "@/lib/tag-aliases-server";
import {
  canonicalTagSlugs,
  equivalentTagSlugs,
  type TagAliasIndex,
} from "@/lib/tag-aliases";
import { DEFAULT_ALTER_EGO } from "@/lib/alterEgo";

// The first identity is the subject. Only caller-selected memberships follow it.
export function identityEvidence(
  post: TaggedPost,
  subjects: readonly string[],
  aliases: TagAliasIndex,
) {
  const tags = canonicalTagSlugs(post.tags, aliases);
  const matches = subjects.filter((t) => tags.includes(t));
  const direct = matches.includes(subjects[0]);
  const affiliated = matches.some((t) => t !== subjects[0]);
  return {
    ...post,
    alterEgo: post.alterEgo ?? DEFAULT_ALTER_EGO,
    infinityStone: !!post.infinityStone,
    direct,
    affiliated,
    tags: [...new Set([...matches, ...tags])],
    searchTerms: post.tags,
    reasons: matches.map(
      (t) => (t === subjects[0] ? "Direct" : "Via") + " #" + t,
    ),
  };
}
export async function getIdentityTaggedPosts(tags: readonly string[]) {
  const aliases = await getTagAliasSnapshot();
  const subjects = canonicalTagSlugs([...tags], aliases);
  const targets = [
    ...new Set(subjects.flatMap((t) => equivalentTagSlugs(t, aliases))),
  ];
  return getTaggedPostsForTags(targets).map((post) =>
    identityEvidence(post, subjects, aliases),
  );
}
