import type { Route } from "next";
import type { RecentBlogPost } from "@/lib/blog";
import { fmtDate } from "@/lib/datetime";
import { HomeCardRowLink, HomeCardRowSpinner } from "./home-card-row";
export function HomeChronicle({
  post,
}: {
  post: RecentBlogPost & { href: Route };
}) {
  return (
    <HomeCardRowLink href={post.href} className="flex items-baseline gap-2">
      <span className="min-w-0 underline [overflow-wrap:anywhere]">
        {post.title}
        {post.infinityStone && <span aria-label="Infinity Stone"> 💎</span>}
      </span>
      <span className="ml-auto flex flex-wrap justify-end gap-x-2 text-xs">
        {post.persona}
        <time className="whitespace-nowrap" dateTime={post.publishedAt}>
          {fmtDate(post.publishedAt)}
        </time>
        <HomeCardRowSpinner />
      </span>
    </HomeCardRowLink>
  );
}
