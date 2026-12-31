import type { MetadataRoute } from "next";
import { getPublishedPosts } from "@/lib/blog";
import { isNextBuild } from "@/lib/env";
import { PERSONA_RELEASE_FEEDS } from "@/lib/persona-release-feeds";
import { getScrollsPage } from "@/lib/scrolls";
import { authoredCanonical, canonicalFor, chronicleUrl } from "@/lib/seo/url";

// Scrolls are request-time data. Never bake an empty directory into the build.
export const dynamic = "force-dynamic";

const entrances = [
  "/",
  "/credits",
  "/stats",
  "/shaolin",
  "/shaolin/tags",
  ...Object.values(PERSONA_RELEASE_FEEDS).flatMap(({ baseRoute }) => [
    baseRoute,
    `${baseRoute}/releases`,
  ]),
  "/mark2/shaolin-scrolls",
  "/cardattack/homies",
  "/cardattack/clans",
  "/cardattack/categories",
  "/cardattack/tcdb-trades",
  "/cardattack/tcdb-trade-partners",
  "/cardattack/hof",
  "/cardattack/set-collector",
  "/cardattack/lcs",
  "/cardattack/usps",
  "/theabbott/crates",
  "/theabbott/homies",
  "/theabbott/clans",
  "/theabbott/heels-have-eyes",
  "/theabbott/roadwork-rappin",
  "/tullyelly/ruins",
  "/unclejimmy/fam",
  "/unclejimmy/squads",
  "/unclejimmy/squad",
  "/unclejimmy/squad/volleyball",
  "/unclejimmy/bricks",
  "/unclejimmy/call-a-save-point",
  "/unclejimmy/golden-age",
  "/unclejimmy/table-schema",
  "/unclejimmy/cute-stamps",
  "/unclejimmy/hug-ball",
  "/unclejimmy/lost",
];

async function addScrolls(urls: Set<string>) {
  let offset = 0;
  try {
    for (;;) {
      const { items, page } = await getScrollsPage({
        limit: 200,
        offset,
        sort: "semver:desc",
      });
      if (!items.length) break;
      for (const { id, status } of items) {
        // The public detail view also serves in-progress and archived releases.
        if (
          /^[1-9]\d*$/.test(id) &&
          ["planned", "released", "archived"].includes(status)
        )
          urls.add(canonicalFor(`/mark2/shaolin-scrolls/${id}`));
      }
      offset += items.length;
      if (offset >= page.total) break;
    }
  } catch {
    console.warn("[sitemap] Scrolls unavailable at offset", offset);
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const urls = new Set(entrances.map(canonicalFor));
  for (const post of getPublishedPosts()) {
    const url = chronicleUrl(post.slug);
    if (url && (!post.canonical || authoredCanonical(post.canonical) === url))
      urls.add(url);
  }
  if (!isNextBuild()) await addScrolls(urls);
  return Array.from(urls, (url) => ({ url }));
}
