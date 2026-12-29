import { getPublishedPosts } from "@/lib/blog";
import { RECENT_LIMIT } from "@/lib/menu.recents";

// Only return canonical published entries. Local history is never evidence.
export async function POST(request: Request) {
  const paths: unknown = await request.json().catch(() => null);
  if (
    !Array.isArray(paths) ||
    paths.length > RECENT_LIMIT ||
    !paths.every(
      (path) =>
        typeof path === "string" && /^\/shaolin\/[a-z0-9-]+$/.test(path),
    )
  )
    return new Response(null, { status: 400 });
  const requested = new Set(paths);
  const links = getPublishedPosts()
    .filter((post) => !post.draft && requested.has(post.url))
    .map(({ title, url }) => ({ title, href: url }));
  return Response.json(links, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
