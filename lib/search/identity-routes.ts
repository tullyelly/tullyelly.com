import "server-only";
import { sql } from "@/lib/db";
import { isNextBuild } from "@/lib/env";
import type { SearchIdentity } from "./identities";

// CardAttack detail pages require a ranking row in addition to tag metadata.
export async function verifyProfiles(matches: SearchIdentity[]) {
  const homies: string[] = [];
  const clans: string[] = [];
  for (const { profile, slug } of matches) {
    if (profile?.startsWith("/cardattack/homies/")) homies.push(slug);
    if (profile?.startsWith("/cardattack/clans/")) clans.push(slug);
  }
  if (!homies.length && !clans.length) return matches;
  const valid = new Set<string>();
  if (!isNextBuild()) {
    try {
      const rows = await sql<{ href: string }>`
        SELECT '/cardattack/homies/' || tag_slug AS href
        FROM dojo.v_homie_tcdb_ranking_route
        WHERE tag_slug = ANY(${homies}::text[])
        UNION
        SELECT '/cardattack/clans/' || r.slug AS href
        FROM dojo.clan_tcdb_ranking_rt r
        JOIN dojo.clan c ON c.id = r.clan_id
        WHERE r.slug = ANY(${clans}::text[])
      `;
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
