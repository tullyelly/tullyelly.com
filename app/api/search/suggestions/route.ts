import { searchResults } from "@/lib/search/site-search";

export async function POST(request: Request) {
  const q: unknown = await request.json().catch(() => null);
  if (typeof q !== "string" || q.trim().length < 3 || q.length > 120)
    return new Response(null, { status: 400 });
  const { identities, results, correction, partial } = await searchResults(q);
  const people = identities
    .slice(0, 2)
    .flatMap(({ profile, archive, name, context }) => [
      ...(profile
        ? [{ href: profile, title: name, detail: context + " · Profile" }]
        : []),
      ...(archive
        ? [
            {
              href: archive,
              title: name,
              detail: context + " · Tagged Chronicles",
            },
          ]
        : []),
    ]);
  const records = results
    .filter((r) => r.type === "record")
    .slice(0, 3)
    .map(({ title, href, category }) => ({ title, href, detail: category }));
  const stories = results
    .filter((r) => r.type === "chronicle")
    .slice(0, 3)
    .map(({ title, href, reason }) => ({
      title,
      href,
      detail: "Chronicle · " + reason,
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
