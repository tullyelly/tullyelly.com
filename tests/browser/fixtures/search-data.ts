// Database-free reader substitutes for the routed search fixture.
import type { Post } from "contentlayer/generated";
declare const SEARCH_POSTS: Post[];
export function getPublishedPosts() {
  if (!sessionStorage.getItem("search-polish")) return SEARCH_POSTS;
  // Synthetic eligible archive for the squad, independent of its profile.
  return SEARCH_POSTS.map((post) =>
    post.slug === "giannis-lovefest"
      ? { ...post, tags: [...(post.tags ?? []), "giannis-lovefest"] }
      : post,
  );
}
export async function getTagAliasSnapshot() {
  return new Map();
}
export async function getMenu() {
  return {
    tree: [
      "/cardattack/tcdb-trades",
      "/cardattack/homies",
      "/cardattack/clans",
      "/unclejimmy/squads",
      "/shaolin/tags",
      ...(sessionStorage.getItem("search-polish")
        ? ["/mark2/shaolin-scrolls", "/unclejimmy/bricks"]
        : []),
    ].map((href) => ({
      kind: "link",
      id: href,
      href,
      label: href.split("/").pop(),
    })),
  };
}
export async function getTagMetadataSnapshot() {
  const players = [
    {
      slug: "bucks-n-six",
      displayName: "Milwaukee Bucks",
      href: "/cardattack/clans/bucks-n-six",
      hrefKind: "clan",
      meta: {
        identity: { kind: "group", contexts: { cardattack: { role: "clan" } } },
      },
    },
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
export const sql = async () => [
  { href: "/cardattack/homies/freak" },
  { href: "/cardattack/clans/bucks-n-six" },
];
export const makeListGenerateMetadata = () => undefined;
export const listTcdbTradesFromDb = async () => [
  {
    tradeId: "880998",
    partner: "Fixture partner",
    status: "Completed",
    startDate: "2025-04-01",
  },
];
export const getSetCollectorDetailHref = (slug: string) =>
  "/cardattack/set-collector/" + slug;
export const listSetCollectorSummaryRows = async () => [];
export const listTcdbTradePartnersFromDb = listSetCollectorSummaryRows;
export const listBricksSummaries = async () => [
  { publicId: "30732", setName: "LEGO 30732" },
];
export const listUspsSummaries = listSetCollectorSummaryRows;
export const listLcsSummaries = listSetCollectorSummaryRows;
export const getVolleyballTournamentListSummaries = listSetCollectorSummaryRows;
export const listReviewSummariesFromContent = () => [];
export const getScrolls = async () => [
  { id: 135, name: "Standards", semver: "v2.7.10", release_date: "2026-04-20" },
];
export const extractReviewSectionsWithOffsets = () => [];

export const resolveCanonicalTagSlug = async (slug: string) => slug;

export const listIdentityGroups = async (slug: string) =>
  slug === "freak" ? [{ slug: "bucks-n-six" }] : [];
export const listGroupMembers = async (slug: string) =>
  slug === "bucks-n-six" ? [{ slug: "freak" }] : [];
export const listCollectionInspirations = async () => [];
export const listCollectionsInspiredBy = async () => [];
