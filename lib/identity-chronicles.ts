import "server-only";
import { getTaggedPostsForTags } from "@/lib/blog";
import { getTagAliasSnapshot } from "@/lib/tag-aliases-server";
import { canonicalTagSlugs, equivalentTagSlugs } from "@/lib/tag-aliases";
import { identityEvidence } from "./identity-evidence";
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
