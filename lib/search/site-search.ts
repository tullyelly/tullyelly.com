import "server-only";
import type { Passages } from "../chronicle-passages";
import { findPassages } from "./passages";
import { normalize } from "./matching";
import { getTagMetadataSnapshot } from "@/lib/tags-server";
import {
  collectIdentities,
  rankIdentities,
  type SearchIdentity,
} from "./identities";
import { verifyProfiles } from "./identity-routes";
import { getTagAliasSnapshot } from "@/lib/tag-aliases-server";
import { equivalentTagSlugs, type TagAliasIndex } from "@/lib/tag-aliases";

import type { Post } from "contentlayer/generated";
import { getPublishedPosts } from "@/lib/blog";
import { flattenLinks } from "@/lib/menu.flatten";
import { getMenu } from "@/lib/menu/getMenu";

export const DEFAULT_SITE_SEARCH_LIMIT = 30;

export type SiteSearchDocument = {
  source?: Passages;
  date?: string;
  stone?: boolean;
  tags?: string[];
  type: "page" | "chronicle";
  title: string;
  href: string;
  description: string;
  keywords: string[];
  category?: string;
  persona?: string;
  external?: boolean;
  target?: "_self" | "_blank";
};

export type SiteSearchResult = Omit<SiteSearchDocument, "source"> & {
  id: string;
  reason: string;
  passages?: string[];
  score: number;
};

function canonicalHref(href: string): string {
  const normalized = href.trim();
  if (normalized === "/") return normalized;
  return normalized.replace(/\/$/, "");
}

function scoreDocument(document: SiteSearchDocument, query: string): number {
  const needle = normalize(query);
  if (!needle) return 0;

  let score = 0;
  const title = normalize(document.title);
  if (title === needle) score += 100;
  else if (title.includes(needle)) score += 70;

  const keywords = document.keywords.map(normalize);
  if (keywords.some((value) => value === needle)) score += 50;
  else if (keywords.some((value) => value.includes(needle))) score += 35;

  if (normalize(document.description).includes(needle)) score += 20;
  if (normalize(document.persona ?? "").includes(needle)) score += 15;
  if (normalize(document.category ?? "").includes(needle)) score += 15;
  if (normalize(document.href).includes(needle)) score += 5;

  if (score === 0) {
    const words = needle.split(/\s+/).filter(Boolean);
    const fields = [title, ...keywords, normalize(document.description)];
    if (
      words.length > 1 &&
      words.every((word) => fields.some((field) => field.includes(word)))
    )
      return 1;
  }
  return score;
}

function buildPageDocuments(
  tree: Awaited<ReturnType<typeof getMenu>>["tree"],
  aliases: TagAliasIndex,
): SiteSearchDocument[] {
  return flattenLinks(tree).map((link) => {
    const context = link.pathLabels.slice(0, -1).join(" / ");
    return {
      type: "page",
      title: link.label,
      href: link.href,
      description: link.hint ?? context,
      keywords: [
        ...new Set(
          link.keywords.flatMap((tag) => [
            tag,
            ...equivalentTagSlugs(tag, aliases),
          ]),
        ),
      ],
      category: context || undefined,
      persona: link.persona?.label,
      external: link.kind === "external",
      target: link.target,
    };
  });
}

function buildChronicleDocuments(
  posts: readonly Post[],
  aliases: TagAliasIndex,
): SiteSearchDocument[] {
  return posts
    .filter((post) => !post.draft)
    .map((post) => ({
      type: "chronicle" as const,
      title: post.title,
      source: post.passages as Passages | undefined,
      date: post.date,
      stone: post.infinityStone,
      tags: post.tags,
      href: post.url,
      description: post.summary,
      keywords: [
        ...new Set([
          ...(post.tags ?? []).flatMap((tag) =>
            equivalentTagSlugs(tag, aliases),
          ),
          ...((post.passages as Passages | undefined)?.sections ?? []).map(
            (section) => section.persona,
          ),
        ]),
      ],
      category: "Chronicle",
      persona: post.resolvedAlterEgo,
    }));
}

export function rankSiteSearchDocuments(
  documents: readonly SiteSearchDocument[],
  query: string,
  limit = DEFAULT_SITE_SEARCH_LIMIT,
): SiteSearchResult[] {
  const normalizedQuery = normalize(query);
  if (!normalizedQuery || limit <= 0) return [];

  const byHref = new Map<string, SiteSearchResult>();
  for (const document of documents) {
    const { source, ...record } = document;
    const { excerpt, exact, passages } = findPassages(
      source,
      record.href,
      normalizedQuery,
    );
    const score = Math.max(
      scoreDocument(document, normalizedQuery),
      exact ? 150 : excerpt ? 2 : 0,
    );
    if (score <= 0) continue;

    const key = canonicalHref(document.href);
    const existing = byHref.get(key);
    if (!existing || score > existing.score) {
      byHref.set(key, {
        ...record,
        passages,
        description: excerpt || record.description,
        score,
        id: key,
        reason: exact
          ? "Reference"
          : excerpt
            ? "Passage"
            : normalize(document.title).includes(normalizedQuery)
              ? "Title"
              : "Details",
      });
    }
  }

  return Array.from(byHref.values())
    .sort(
      (a, b) =>
        b.score - a.score ||
        a.title.localeCompare(b.title) ||
        a.href.localeCompare(b.href),
    )
    .slice(0, Math.floor(limit));
}

export async function searchResults(
  query: string,
  limit = DEFAULT_SITE_SEARCH_LIMIT,
) {
  if (!normalize(query)) return { identities: [], results: [] };
  let partial = false;
  function unavailable<T>(fallback: T) {
    partial = true;
    return fallback;
  }
  const [tree, aliases, posts] = await Promise.all([
    getMenu()
      .then((menu) => menu.tree)
      .catch(() => unavailable([])),
    getTagAliasSnapshot().catch(() => unavailable(new Map<string, string>())),
    Promise.resolve()
      .then(() => getPublishedPosts())
      .catch(() => unavailable([])),
  ]);

  const pages = buildPageDocuments(tree, aliases);
  const visible = new Set(
    pages
      .filter((page) => !page.external)
      .map((page) => canonicalHref(page.href)),
  );
  let identities: SearchIdentity[] = [];
  try {
    const candidates = collectIdentities(
      posts,
      aliases,
      await getTagMetadataSnapshot(),
      visible,
    );
    identities = (
      await verifyProfiles(rankIdentities(candidates, query))
    ).slice(0, 4);
  } catch {
    partial = true;
    console.warn("[search] Identity matches unavailable");
  }
  const direct = new Set(
    identities.flatMap((match) => [match.profile, match.archive]),
  );
  const results = rankSiteSearchDocuments(
    [...pages, ...buildChronicleDocuments(posts, aliases)].filter(
      (doc) => !direct.has(canonicalHref(doc.href)),
    ),
    query,
    limit,
  );
  return { identities, results, partial };
}

export async function searchSite(
  query: string,
  limit = DEFAULT_SITE_SEARCH_LIMIT,
) {
  return (await searchResults(query, limit)).results;
}
