// Database-free reader substitutes for the routed search fixture.
import type { Post } from "contentlayer/generated";
declare const SEARCH_POSTS: Post[];
export function getPublishedPosts() {
  return SEARCH_POSTS;
}
export async function getTagAliasSnapshot() {
  return new Map();
}
export async function getMenu() {
  return {
    tree: ["/cardattack/homies", "/unclejimmy/squads", "/shaolin/tags"].map(
      (href) => ({
        kind: "link",
        id: href,
        href,
        label: href.split("/").pop(),
      }),
    ),
  };
}
export async function getTagMetadataSnapshot() {
  const players = [
    {
      slug: "freak",
      displayName: "Giannis Antetokounmpo",
      href: "/cardattack/homies/freak",
      hrefKind: "homie",
      meta: {
        identity: {
          kind: "person",
          contexts: { cardattack: { role: "homie" } },
        },
      },
    },
    {
      slug: "giannis-lovefest",
      displayName: "Giannis Lovefest",
      href: "/unclejimmy/squads/giannis-lovefest",
      hrefKind: "squad",
      meta: {
        identity: {
          kind: "group",
          contexts: { unclejimmy: { role: "squad" } },
        },
      },
    },
  ];
  return new Map(
    players.map((player) => [player.slug, { ...player, isClickable: true }]),
  );
}
export const isNextBuild = () => false;
export const sql = async () => [{ href: "/cardattack/homies/freak" }];
export const makeListGenerateMetadata = () => undefined;
