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
    tree: [
      "/cardattack/tcdb-trades",
      "/cardattack/homies",
      "/cardattack/clans",
      "/unclejimmy/squads",
      "/shaolin/tags",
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
export const listBricksSummaries = listSetCollectorSummaryRows;
export const listUspsSummaries = listSetCollectorSummaryRows;
export const listLcsSummaries = listSetCollectorSummaryRows;
export const getVolleyballTournamentListSummaries = listSetCollectorSummaryRows;
export const listReviewSummariesFromContent = () => [];
export const getScrolls = listSetCollectorSummaryRows;
export const extractReviewSectionsWithOffsets = () => [];

export const resolveCanonicalTagSlug = async (slug: string) => slug;

export const listIdentityGroups = async (slug: string) =>
  slug === "freak" ? [{ slug: "bucks-n-six" }] : [];
export const listGroupMembers = async (slug: string) =>
  slug === "bucks-n-six" ? [{ slug: "freak" }] : [];
export const listCollectionInspirations = async () => [];
export const listCollectionsInspiredBy = async () => [];
