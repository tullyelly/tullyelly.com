import { searchResults } from "@/lib/search/site-search";

export async function POST(request: Request) {
  const q: unknown = await request.json().catch(() => null);
  if (typeof q !== "string" || q.trim().length < 3 || q.length > 120)
    return new Response(null, { status: 400 });
  const { identities, results, correction, partial } = await searchResults(q);
  // collectIdentities has already resolved aliases and checked each action.
  const people = identities
    .slice(0, 2)
    .map(({ profile, archive, name, context }) => ({
      title: name,
      detail: context,
      group: "People and groups",
      href: profile ?? archive!,
      ...(profile && archive && profile !== archive ? { archive } : {}),
      action: profile ? "Profile" : "Tagged stories",
    }));
  const records = results
    .filter((r) => r.type === "record")
    .slice(0, 3)
    .map(({ title, href, category }) => ({
      title,
      href,
      detail: category,
      group: category === "Release" ? "Releases" : "Records",
    }));
  const stories = results
    .filter((r) => r.type === "chronicle")
    .slice(0, 3)
    .map(({ title, href, reason }) => ({
      title,
      href,
      detail: reason,
      group: "Chronicles",
    }));
  return Response.json(
    {
      items: [...people, ...records, ...stories],
      correction,
      ...(partial ? { partial: true } : {}),
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
