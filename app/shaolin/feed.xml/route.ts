import { getPublishedPosts } from "@/lib/blog";

const baseUrl = "https://tullyelly.com";
const xml = (value: string) =>
  value.replace(
    /[<>&"']/g,
    (character) =>
      ({
        "<": "&lt;",
        ">": "&gt;",
        "&": "&amp;",
        '"': "&quot;",
        "'": "&apos;",
      })[character]!,
  );

export function GET() {
  const items = getPublishedPosts()
    .slice(0, 20)
    .map((post) => {
      const url = `${baseUrl}/shaolin/${post.slug}`;
      return `<item><title>${xml(post.title)}</title><description>${xml(post.summary ?? "")}</description><pubDate>${new Date(post.date).toUTCString()}</pubDate><link>${xml(url)}</link><guid isPermaLink="true">${xml(url)}</guid></item>`;
    })
    .join("");
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>Shaolin Chronicles</title><link>${baseUrl}/shaolin</link><description>The Shaolin Chronicles from tullyelly.</description>${items}</channel></rss>`,
    { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } },
  );
}
