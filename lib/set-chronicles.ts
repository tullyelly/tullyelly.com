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
