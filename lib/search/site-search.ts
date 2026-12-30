import "server-only";
import { subjectParts, jointStories } from "./subjects";
import { attachRecordPassages } from "./record-passages";
import { publicRecords, musicRecords } from "./records";
import type { Passages } from "../chronicle-passages";
import { findPassages } from "./passages";
import { normalize, scoreFields, correctionFor } from "./matching";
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

export const DEFAULT_SITE_SEARCH_LIMIT = Infinity;

export type SiteSearchDocument = {
  source?: Passages;
  tags?: string[];
  type: "page" | "chronicle" | "record";
  title: string;
  href: string;
  description: string;
  keywords: string[];
  category?: string;
  date?: string;
  infinityStone?: boolean;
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
      date: post.date,
      infinityStone: post.infinityStone,
      title: post.title,
      source: post.passages as Passages | undefined,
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
      document.type === "record" &&
        [document.title, ...document.keywords].some(
          (t) => normalize(t) === normalizedQuery,
        )
        ? document.category === "Trade partner"
          ? 170
          : 160
        : 0,
      scoreFields(
        document.title,
        document.keywords,
        [
          document.type === "page" ? document.href : "",
          document.description,
          document.persona ?? "",
          document.category ?? "",
        ],
        normalizedQuery,
      ),
      exact ? 150 : excerpt ? 15 : 0,
    );
    if (score <= 0) continue;

    const key =
      document.type === "record"
        ? JSON.stringify([document.category, document.href, document.title])
        : canonicalHref(document.href);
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
  const stories = buildChronicleDocuments(posts, aliases);
  const music: SiteSearchDocument[] = [];
  let candidates: SearchIdentity[] = [];

  try {
    const metadata = await getTagMetadataSnapshot();
    if (visible.has("/theabbott/crates"))
      music.push(...musicRecords(posts, metadata));
    candidates = collectIdentities(posts, aliases, metadata, visible);
  } catch {
    partial = true;
    console.warn("[search] Identity matches unavailable");
  }
  let matches = rankIdentities(candidates, query);
  const records = await publicRecords(visible, () => unavailable([]), posts);
  if (records.length) attachRecordPassages(stories, posts, records);
  const documents = [...pages, ...stories, ...music, ...records];
  // A real prose match must not disappear because a similar name exists.
  let correction: string | undefined;
  if (!matches.length && /^[a-z]{5,24}$/.test(normalize(query))) {
    const results = rankSiteSearchDocuments(documents, query, limit);
    if (results.length)
      return { identities: matches, results, partial, correction };
    correction = correctionFor(normalize(query), [
      ...candidates.flatMap((c) => [c.name, ...c.terms]),
      ...pages.map((d) => d.title),
      ...stories.map((d) => d.title),
    ]);
    if (!correction)
      return { identities: matches, results, partial, correction };
    matches = rankIdentities(candidates, correction);
  }
  const identities = await verifyProfiles(matches);
  const effective = correction ?? query;
  const exact = identities.filter((c) =>
    [c.name, ...c.terms].some((t) => normalize(t) === normalize(effective)),
  );
  const subject =
    exact.length === 1
      ? exact[0]
      : identities.length === 1
        ? identities[0]
        : undefined;
  if (subject?.archive) {
    for (const story of stories)
      if (story.keywords.includes(subject.slug)) {
        story.keywords.push(effective);
      }
  }
  const direct = new Set(
    identities.flatMap((match) => [match.profile, match.archive]),
  );
  const results = rankSiteSearchDocuments(
    documents.filter((doc) => !direct.has(canonicalHref(doc.href))),
    effective,
    limit,
  );
  for (const result of results)
    if (
      subject?.archive &&
      result.keywords.includes(subject.slug) &&
      !result.passages?.length
    )
      result.reason = "Tagged · " + subject.name;
  const parts = subjectParts(effective, candidates, records);
  const shared = jointStories(parts, stories, aliases);
  const alternatives = parts.flatMap((part, index) =>
    part.choices.length > 1
      ? part.choices.map((choice) => ({
          name: choice.name,
          query: parts
            .map((p, i) => (i === index ? choice.id : p.text))
            .join(" "),
        }))
      : [],
  );
  const remove =
    shared && shared.selected.length > 1
      ? shared.selected.map((item) => ({
          name: item.name,
          query: parts
            .filter((p) => p.choices[0].id !== item.id)
            .map((p) => p.text)
            .join(" "),
        }))
      : undefined;
  const combined = [...(shared?.results ?? []), ...results];
  const unique = [
    ...new Map(combined.reverse().map((hit) => [hit.id, hit])).values(),
  ].sort(
    (a, b) =>
      b.score - a.score ||
      a.title.localeCompare(b.title) ||
      a.href.localeCompare(b.href),
  );
  return {
    identities,
    results: shared ? unique.slice(0, limit) : results,
    partial,
    correction,
    remove,
    alternatives,
    sharedCount: shared?.results.length,
  };
}

export async function searchSite(
  query: string,
  limit = DEFAULT_SITE_SEARCH_LIMIT,
) {
  return (await searchResults(query, limit)).results;
}
