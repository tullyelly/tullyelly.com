import "server-only";
import { containsStonePath } from "@/lib/stone-privacy";

import { isNextBuild } from "@/lib/env";
import { directories, type Reference } from "@/lib/experiences/explore";
import { references } from "./record-passages";
import { sourceOrdinal } from "@/lib/chronicle-passages";
import { connectedStories } from "./connections";
import { subjectParts, jointStories } from "./subjects";
import { attachRecordPassages } from "./record-passages";
import { publicRecords, musicRecords } from "./records";
import { passageHref, type Passages } from "../chronicle-passages";
import { findPassages } from "./passages";
import { normalize, scoreFields, correctionFor } from "./matching";
import { getTagMetadataSnapshot } from "@/lib/tags-server";
import {
  collectIdentities,
  rankIdentities,
  writingEvidence,
  type SearchIdentity,
} from "./identities";
import { verifyProfiles } from "./identity-routes";
import { getTagAliasSnapshot } from "@/lib/tag-aliases-server";
import {
  canonicalTagSlug,
  equivalentTagSlugs,
  type TagAliasIndex,
} from "@/lib/tag-aliases";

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
  personas?: string[];
  external?: boolean;
  target?: "_self" | "_blank";
};

export type SiteSearchResult = Omit<SiteSearchDocument, "source"> & {
  id: string;
  reason: string;
  related?: boolean;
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
  return flattenLinks(tree)
    .filter((link) => !containsStonePath(link.href))
    .map((link) => {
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
      personas: [
        ...new Set([
          post.resolvedAlterEgo,
          ...((post.passages as Passages | undefined)?.sections ?? []).map(
            (s) => s.persona,
          ),
        ]),
      ],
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
  includeRelated = false,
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
  const uses = subject && writingEvidence(subject, effective);
  const alias = subject?.aliases?.some(
    (a) => normalize(a) === normalize(effective),
  );
  const usedUrls = new Set(
    posts.filter((p) => uses?.has(p.slug) && !p.draft).map((p) => p.url),
  );
  if (subject?.archive) {
    for (const story of stories)
      if (
        story.keywords.includes(subject.slug) &&
        (!uses || usedUrls.has(story.href))
      )
        story.keywords.push(effective);
  }
  const direct = new Set(
    identities.flatMap((match) => [match.profile, match.archive]),
  );
  const results = rankSiteSearchDocuments(
    documents.filter((doc) => !direct.has(canonicalHref(doc.href))),
    effective,
    limit,
  );
  for (const result of results) {
    if (
      result.type !== "chronicle" ||
      !subject?.archive ||
      !result.keywords.includes(subject.slug)
    )
      continue;
    if (uses && usedUrls.has(result.href)) {
      result.reason = "Written as “" + effective + "” · " + subject.name;
      const source = stories.find(
        (story) => story.href === result.href,
      )?.source;
      const proven = source?.subjects?.filter(
        (m) =>
          canonicalTagSlug(m.slug, aliases) === subject.slug &&
          normalize(m.label ?? "") === normalize(effective),
      );
      result.passages = [
        ...new Set(
          proven?.flatMap((m) =>
            m.ordinal && source?.sections[m.ordinal - 1]?.ordinal === m.ordinal
              ? [passageHref(result.href, m.ordinal)]
              : [],
          ),
        ),
      ];
    } else if (alias) result.reason = "Alias for " + subject.name;
    else if (!uses && !result.passages?.length)
      result.reason = "Tagged · " + subject.name;
  }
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
  const ranked = shared ? unique.slice(0, limit) : results;
  const explore = subject?.archive && !shared ? subject : undefined;
  let related: SiteSearchResult[] = [];
  if (includeRelated && explore) {
    try {
      related = await connectedStories(
        explore,
        candidates,
        stories,
        aliases,
        new Set(ranked.map((r) => r.href)),
      );
    } catch {
      partial = true;
    }
  }
  return {
    identities,
    explore: explore?.name,
    relatedCount: related.length,
    results: [...ranked, ...related].slice(0, limit),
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
// Use the same eligible public records as search, once per request.
export async function experienceCatalog() {
  if (isNextBuild())
    return {
      records: [],
      links: new Map<string, Reference[]>(),
      visible: new Set<string>(),
      partial: true,
    };
  let partial = false;
  const failed = () => {
    partial = true;
  };
  const menu = await getMenu().catch(() => {
    failed();
    return null;
  });
  const visible = new Set(
    buildPageDocuments(menu?.tree ?? [], new Map())
      .filter((p) => !p.external)
      .map((p) => canonicalHref(p.href))
      .filter((href) => Object.values(directories).includes(href)),
  );
  const posts = getPublishedPosts().filter((p) => !p.draft);
  const records = await publicRecords(visible, failed, posts);
  const links = new Map<string, Reference[]>();
  const eligible = new Set(records.map((r) => r.href));
  for (const post of posts) {
    const source = post.passages as Passages | undefined;
    const add = (path: string, ordinal?: number) => {
      if (!eligible.has(path)) return;
      const href = passageHref(post.url, ordinal);
      const list = links.get(path) ?? [];
      if (!list.some((s) => s.href === href))
        list.push({
          href,
          title: post.title + (ordinal ? " · section " + ordinal : ""),
          date: post.date.slice(0, 10),
        });
      links.set(path, list);
    };
    for (const block of source?.search ?? [])
      if (block.recordPath) add(block.recordPath, block.ordinal);
    for (const ref of references(post))
      add(ref.href, sourceOrdinal(source, ref.offset));
  }
  if (visible.has("/theabbott/crates")) {
    const names = await getTagMetadataSnapshot().catch(() => {
      failed();
      return new Map();
    });
    for (const r of musicRecords(posts, names))
      records.push({ ...r, category: "Music appearance" });
  }
  return { records, links, visible, partial };
}
