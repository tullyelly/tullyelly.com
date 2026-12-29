import { canonicalTagSlug, type TagAliasIndex } from "@/lib/tag-aliases";
import { allPosts, Post } from "contentlayer/generated";

export type RecentBlogPost = {
  slug: string;
  title: string;
  publishedAt: string;
  infinityStone?: boolean;
  persona?: string;
};

export type TaggedPost = {
  alterEgo?: import("./alterEgo").AlterEgo;
  infinityStone?: boolean;
  slug: string;
  title: string;
  summary: string;
  date: string;
  url: string;
  tags: string[];
};

export function isPublished(p: Post) {
  return !p.draft;
}

export function byDateDesc(a: Post, b: Post) {
  return (
    new Date(b.date).getTime() - new Date(a.date).getTime() ||
    a.slug.localeCompare(b.slug)
  );
}

let publishedSource: Post[] | undefined;
let publishedPosts: Post[] = [];

export function getPublishedPosts(): Post[] {
  if (publishedSource !== allPosts) {
    publishedPosts = allPosts.filter(isPublished).sort(byDateDesc);
    publishedSource = allPosts;
  }
  return [...publishedPosts];
}

export async function getRecentBlogPosts(limit = 5): Promise<RecentBlogPost[]> {
  const safeLimit = Number.isFinite(limit) ? Math.max(0, Math.floor(limit)) : 0;

  return getPublishedPosts()
    .slice(0, safeLimit)
    .map((post) => ({
      slug: post.slug,
      title: post.title,
      infinityStone: post.infinityStone,
      persona: post.resolvedAlterEgo,
      publishedAt: new Date(post.date).toISOString(),
    }));
}

export async function getInfinityStonePosts(): Promise<RecentBlogPost[]> {
  return getPublishedPosts()
    .filter((post) => post.infinityStone)
    .map((post) => ({
      slug: post.slug,
      title: post.title,
      infinityStone: post.infinityStone,
      persona: post.resolvedAlterEgo,
      publishedAt: new Date(post.date).toISOString(),
    }));
}

export function getTagsWithCounts(
  posts: Post[],
  aliases: TagAliasIndex = new Map(),
): Record<string, number> {
  const map: Record<string, number> = {};
  for (const p of posts) {
    for (const t of new Set(
      (p.tags ?? []).map((x) => canonicalTagSlug(x, aliases)),
    )) {
      map[t] = (map[t] ?? 0) + 1;
    }
  }
  return map;
}

export function paginate<T>(items: T[], page: number, perPage: number) {
  const total = items.length;
  const pages = Math.max(1, Math.ceil(total / perPage));
  const current = Math.min(Math.max(page, 1), pages);
  const start = (current - 1) * perPage;
  const end = start + perPage;
  return { items: items.slice(start, end), total, pages, current, perPage };
}

export function getPostsByTag(tag: string): Post[] {
  const target = tag.trim().toLowerCase();
  if (!target) return [];
  return getPublishedPosts().filter((post) =>
    (post.tags ?? []).some((t) => t.toLowerCase() === target),
  );
}

export function getTaggedPosts(tag: string): TaggedPost[] {
  return getTaggedPostsForTags([tag]);
}

export function getTaggedPostsForTags(tags: readonly string[]): TaggedPost[] {
  const targets = new Set(
    tags.map((tag) => tag.trim().toLowerCase()).filter(Boolean),
  );
  if (targets.size === 0) return [];

  return getPublishedPosts()
    .filter((post) =>
      (post.tags ?? []).some((tag) => targets.has(tag.toLowerCase())),
    )
    .map((post) => ({
      slug: post.slug,
      title: post.title,
      summary: post.summary ?? "",
      alterEgo: post.resolvedAlterEgo as import("./alterEgo").AlterEgo,
      infinityStone: post.infinityStone,
      date: post.date,
      url: post.url,
      tags: (post.tags ?? []).map((t) => t.toLowerCase()),
    }));
}
