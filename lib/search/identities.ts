import { normalize as words } from "./matching";
import { getPersonTagUsages } from "@/lib/chronicle-tag-usages";
import type { ChroniclePersonTagSource } from "@/lib/chronicle-person-tags";
import { readIdentityMetadata } from "@/lib/identity";
import { canonicalTagSlug, type TagAliasIndex } from "@/lib/tag-aliases";
import { getDefaultTagHref } from "@/lib/tags";
import type { TagMetadata } from "@/lib/tags-server";

export type SearchIdentity = {
  slug: string;
  name: string;
  context: string;
  profile?: string;
  archive?: string;
  count?: number;
  terms: string[];
};

const directories = [
  ["cardattack", "homies", "homie", "person", "CardAttack · Homie"],
  ["cardattack", "clans", "clan", "group", "CardAttack · Clan"],
  ["theabbott", "homies", "homie", "person", "The Abbott · Homie"],
  ["theabbott", "clans", "clan", "group", "The Abbott · Clan"],
  ["unclejimmy", "fam", "fam", "person", "Uncle Jimmy · Fam"],
  ["unclejimmy", "squads", "squad", "group", "Uncle Jimmy · Squad"],
] as const;

export function collectIdentities(
  posts: readonly (ChroniclePersonTagSource & { tags?: readonly string[] })[],
  aliases: TagAliasIndex,
  metadata: ReadonlyMap<string, TagMetadata>,
  visible: ReadonlySet<string>,
) {
  const subjects = new Map<string, SearchIdentity>();
  const canBrowse = visible.has("/shaolin/tags");
  for (const [slug, row] of metadata) {
    if (
      !row.isClickable ||
      aliases.has(slug) ||
      !/^[a-z0-9_-]+(?:\.[a-z0-9_-]+)*$/.test(slug)
    )
      continue;
    const { kind, contexts } = readIdentityMetadata(row.meta);
    for (const [persona, path, role, type, context] of directories) {
      const directory = "/" + persona + "/" + path;
      const href = directory + "/" + slug;
      const entry = contexts[persona];
      if (
        !visible.has(directory) ||
        kind !== type ||
        entry?.role !== role ||
        row.hrefKind !== (role === "fam" ? "squad" : role)
      )
        continue;
      // A stale profile must not suppress an independently verified archive.
      const profile =
        row.href === href && (!entry.href || entry.href === href)
          ? href
          : undefined;
      if (!profile && !canBrowse) continue;
      subjects.set(slug, {
        slug,
        name: row.displayName,
        context,
        profile,
        terms: [slug],
        count: canBrowse ? 0 : undefined,
      });
      break;
    }
  }
  for (const [source, target] of aliases) {
    const row = metadata.get(source);
    if (row?.isClickable)
      subjects.get(target)?.terms.push(source, row.displayName);
  }
  const seen = new Set<string>();
  for (const post of posts) {
    if (post.draft || seen.has(post.slug)) continue;
    seen.add(post.slug);
    const tags = new Set(
      post.tags?.map((tag) => canonicalTagSlug(tag, aliases)),
    );
    for (const slug of tags) {
      const subject = subjects.get(slug);
      if (subject && subject.count !== undefined) {
        subject.count++;
        subject.archive = getDefaultTagHref(slug);
      }
    }
    for (const usage of getPersonTagUsages(post)) {
      const slug = canonicalTagSlug(usage.tag, aliases);
      if (tags.has(slug)) subjects.get(slug)?.terms.push(usage.displayName);
    }
  }
  return [...subjects.values()].filter((s) => s.profile || s.archive);
}

export function rankIdentities(subjects: SearchIdentity[], query: string) {
  const needle = words(query).trim();
  if (!needle) return [];
  const tokens = needle.split(" ");
  function score(value: string, primary: boolean) {
    const name = words(value);
    if (name === needle) return primary ? 6 : 5;
    if (/^\d+$/.test(needle) || needle.length < 3) return 0;
    if (!/\d/.test(needle) && name.startsWith(needle)) return primary ? 4 : 3;
    const parts = name.split(" ");
    return tokens.every((token) =>
      parts.some((part) =>
        /\d/.test(token) ? part === token : part.startsWith(token),
      ),
    )
      ? primary
        ? 2
        : 1
      : 0;
  }
  return subjects
    .map((subject) => ({
      subject,
      score: subject.terms.reduce(
        (best, term) => Math.max(best, score(term, false)),
        score(subject.name, true),
      ),
    }))
    .filter((item) => item.score > 0)
    .sort(
      (a, b) =>
        b.score - a.score ||
        a.subject.name.localeCompare(b.subject.name) ||
        a.subject.slug.localeCompare(b.subject.slug),
    )
    .map((item) => item.subject);
}
