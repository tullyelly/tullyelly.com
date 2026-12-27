import "server-only";
import { sql } from "@/lib/db";
import { isNextBuild } from "@/lib/env";
import type { SearchIdentity } from "./identities";

// CardAttack detail pages require a ranking row in addition to tag metadata.
export async function verifyProfiles(matches: SearchIdentity[]) {
  const routes = matches.flatMap((m) =>
    m.profile?.startsWith("/cardattack/") ? [m.profile] : [],
  );
  if (!routes.length) return matches;
  const valid = new Set<string>();
  if (!isNextBuild()) {
    try {
      const rows = await sql<{ href: string }>`
 SELECT '/cardattack/homies/' || tag_slug AS href FROM dojo.v_homie_tcdb_ranking_route
 WHERE tag_slug = ANY(${routes.filter((r) => r.startsWith("/cardattack/homies/")).map((r) => r.split("/")[3])}::text[])
 UNION
 SELECT '/cardattack/clans/' || r.slug AS href FROM dojo.clan_tcdb_ranking_rt r
 JOIN dojo.clan c ON c.id=r.clan_id
 WHERE r.slug = ANY(${routes.filter((r) => r.startsWith("/cardattack/clans/")).map((r) => r.split("/")[3])}::text[])`;
      for (const row of rows) valid.add(row.href);
    } catch {
      console.warn("[search] CardAttack routes unavailable");
    }
  }
  return matches.flatMap((m) => {
    if (!m.profile?.startsWith("/cardattack/") || valid.has(m.profile))
      return [m];
    return m.archive ? [{ ...m, profile: undefined }] : [];
  });
}
