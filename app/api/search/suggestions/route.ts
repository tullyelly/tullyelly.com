import { suggest } from "@/lib/search/suggestions";
import { searchResults } from "@/lib/search/site-search";

export async function POST(request: Request) {
  const q: unknown = await request.json().catch(() => null);
  if (typeof q !== "string" || q.trim().length < 3 || q.length > 120)
    return new Response(null, { status: 400 });
  const { identities, results, correction, partial } = await searchResults(q);
  return Response.json(
    {
      items: suggest(correction ?? q, identities, results),
      correction,
      ...(partial ? { partial: true } : {}),
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
