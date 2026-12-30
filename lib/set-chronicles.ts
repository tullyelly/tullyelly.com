import { normalizeSetCollectorSlug } from "./set-collector-types";
import { passageHref, type Passages } from "./chronicle-passages";

type Source = {
  url: string;
  title: string;
  date: string;
  draft?: boolean;
  passages?: Passages;
};
export function indexSetChronicles(posts: readonly Source[]) {
  const index = new Map<
    string,
    {
      url: string;
      title: string;
      date: string;
      trade?: string;
      ordinal?: number;
    }[]
  >();
  for (const post of posts
    .filter((p) => !p.draft)
    .sort((a, b) => b.date.localeCompare(a.date))) {
    if (!post.passages) continue;
    for (const { slug, ordinal } of post.passages.mentions) {
      const list = index.get(slug) ?? [];
      const section = ordinal ? post.passages.sections[ordinal - 1] : undefined;
      const url = passageHref(post.url, section?.ordinal);
      if (!list.some((entry) => entry.url === url))
        list.push({
          url,
          date: post.date,
          title: post.title,
          trade: section?.trade,
          ordinal: section?.ordinal,
        });
      index.set(slug, list);
    }
  }
  return (slug: string) => index.get(normalizeSetCollectorSlug(slug)) ?? [];
}

import type { Post } from "contentlayer/generated";
import { chronicleRow } from "./chronicle-row";
import type { ChronicleListRow } from "@/app/shaolin/_components/ChronicleListClient";

export function setStoryRows(
  posts: readonly Post[],
  setSlug: string,
  name: string,
  find = indexSetChronicles(posts),
) {
  const entries = find(setSlug);
  const byUrl = new Map(posts.filter((p) => !p.draft).map((p) => [p.url, p]));
  const rows = new Map<string, ChronicleListRow>();
  for (const entry of entries) {
    const post = byUrl.get(entry.url.split("#")[0]);
    if (!post) continue;
    let row = rows.get(post.slug);
    if (!row) {
      row = {
        ...chronicleRow(post, new Map()),
        reasons: ["Mentions " + name],
        jumps: [],
      };
      rows.set(post.slug, row);
    }
    if (entry.ordinal)
      row.jumps?.push({
        href: entry.url,
        label:
          "Section " +
          entry.ordinal +
          (entry.trade ? " · Trade #" + entry.trade : ""),
      });
  }
  return [...rows.values()];
}
