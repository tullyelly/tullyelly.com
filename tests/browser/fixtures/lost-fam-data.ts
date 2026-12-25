// Only replace the profile loaders. Keep the Fam templates, headings, links,
// and empty states in the signed-out HTML served to the test browser.
export const getIdentityBySlug = async (slug: string) => ({
  slug,
  displayName: slug,
  metadata: { kind: "person", contexts: { unclejimmy: { role: "fam" } } },
});
export const listIdentityAncestorGroups = async () => [];
export const getIdentityTaggedPosts = async () => [];
export const getVolleyballTournamentListSummaries = async () => [];
export const loadCollectionRelationshipData = async () => ({
  available: true,
  entries: [],
  aliases: [],
});

// A group or alias branch would mean the route rendered the wrong identity.
export function getIdentityHref(): never {
  throw new Error("Expected a canonical Fam profile");
}
export const listGroupMembers = getIdentityHref;
export const listIdentityDescendants = getIdentityHref;
export const listIdentityGroups = getIdentityHref;
