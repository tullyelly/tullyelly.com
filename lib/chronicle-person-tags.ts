import { canonicalTagSlug, type TagAliasIndex } from "@/lib/tag-aliases";
import { allPosts } from "contentlayer/generated";

export type ChroniclePersonTagUsage = {
  tag: string;
  displayName: string;
};

export type ChroniclePersonTagSource = {
  slug: string;
  draft?: boolean;
  clanTagUsages?: unknown;
  personTagUsages?: unknown;
};

export type ChronicleTagDisplayName = {
  displayName: string;
  count: number;
  chronicleCount: number;
};

export type ChroniclePersonTagCount = {
  tag: string;
  count: number;
  chronicleCount: number;
};

function isChroniclePersonTagUsage(
  value: unknown,
): value is ChroniclePersonTagUsage {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.tag === "string" &&
    typeof candidate.displayName === "string"
  );
}

export function getPersonTagUsages(
  post: ChroniclePersonTagSource,
  includeClanTagUsages = true,
): ChroniclePersonTagUsage[] {
  const usages = [
    ...(Array.isArray(post.personTagUsages) ? post.personTagUsages : []),
    ...(includeClanTagUsages && Array.isArray(post.clanTagUsages)
      ? post.clanTagUsages
      : []),
  ];

  return usages.filter(isChroniclePersonTagUsage);
}

function trimToValue(value: string): string | null {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function collectChronicleTagDisplayNames(
  posts: readonly ChroniclePersonTagSource[],
  tag: string,
  options: { includeClanTagUsages?: boolean; aliases?: TagAliasIndex } = {},
): ChronicleTagDisplayName[] {
  const aliases = options.aliases ?? new Map<string, string>();
  const targetSlug = canonicalTagSlug(tag, aliases);
  if (!targetSlug) return [];

  const byDisplayName = new Map<
    string,
    { displayName: string; count: number; chronicleSlugs: Set<string> }
  >();

  for (const post of posts) {
    if (post.draft) continue;

    for (const usage of getPersonTagUsages(
      post,
      options.includeClanTagUsages ?? true,
    )) {
      if (canonicalTagSlug(usage.tag, aliases) !== targetSlug) continue;

      const displayName = trimToValue(usage.displayName) ?? usage.tag;
      const key = displayName;
      const existing = byDisplayName.get(key);

      if (existing) {
        existing.count += 1;
        existing.chronicleSlugs.add(post.slug);
      } else {
        byDisplayName.set(key, {
          displayName,
          count: 1,
          chronicleSlugs: new Set([post.slug]),
        });
      }
    }
  }

  return Array.from(byDisplayName.values())
    .map(({ displayName, count, chronicleSlugs }) => ({
      displayName,
      count,
      chronicleCount: chronicleSlugs.size,
    }))
    .sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      return a.displayName.localeCompare(b.displayName);
    });
}

export function listChronicleTagDisplayNames(
  tag: string,
  aliases?: TagAliasIndex,
): ChronicleTagDisplayName[] {
  return collectChronicleTagDisplayNames(
    allPosts as readonly ChroniclePersonTagSource[],
    tag,
    { aliases },
  );
}

export function listChroniclePersonTagDisplayNames(
  tag: string,
  aliases?: TagAliasIndex,
): ChronicleTagDisplayName[] {
  return collectChronicleTagDisplayNames(
    allPosts as readonly ChroniclePersonTagSource[],
    tag,
    { includeClanTagUsages: false, aliases },
  );
}

export function collectChroniclePersonTagCounts(
  posts: readonly ChroniclePersonTagSource[],
  allowedTags: readonly string[],
  limit = 10,
  aliases: TagAliasIndex = new Map(),
): ChroniclePersonTagCount[] {
  const allowed = new Set(
    allowedTags
      .map((tag) => canonicalTagSlug(tag, aliases))
      .filter((tag) => tag.length > 0),
  );
  const safeLimit = Number.isFinite(limit) ? Math.max(0, Math.floor(limit)) : 0;
  const counts = new Map<
    string,
    { count: number; chronicleSlugs: Set<string> }
  >();

  for (const post of posts) {
    if (post.draft || !Array.isArray(post.personTagUsages)) continue;

    for (const value of post.personTagUsages) {
      if (!isChroniclePersonTagUsage(value)) continue;
      const tag = canonicalTagSlug(value.tag, aliases);
      if (!allowed.has(tag)) continue;
      const current = counts.get(tag);
      if (current) {
        current.count += 1;
        current.chronicleSlugs.add(post.slug);
      } else {
        counts.set(tag, {
          count: 1,
          chronicleSlugs: new Set([post.slug]),
        });
      }
    }
  }

  return Array.from(counts.entries())
    .map(([tag, value]) => ({
      tag,
      count: value.count,
      chronicleCount: value.chronicleSlugs.size,
    }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag))
    .slice(0, safeLimit);
}

export function listChroniclePersonTagCounts(
  allowedTags: readonly string[],
  limit = 10,
  aliases: TagAliasIndex = new Map(),
): ChroniclePersonTagCount[] {
  return collectChroniclePersonTagCounts(
    allPosts as readonly ChroniclePersonTagSource[],
    allowedTags,
    limit,
    aliases,
  );
}
