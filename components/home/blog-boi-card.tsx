import type { Route } from "next";

import { CardInfoPopover } from "@/components/home/card-info-popover";
import {
  HomeCardRowLink,
  HomeCardRowSpinner,
  HomeCardRows,
} from "@/components/home/home-card-row";
import { HomeCard } from "@/components/home/home-card";
import { HomeChronicle } from "./home-chronicle";
import { getRecentBlogPosts, type RecentBlogPost } from "@/lib/blog";

export async function BlogBoiCard({
  excludeSlug,
}: { excludeSlug?: string } = {}) {
  const posts: RecentBlogPost[] = await getRecentBlogPosts(5);
  const postsWithDate = posts
    .filter((post) => post.slug !== excludeSlug)
    .map((post) => ({
      ...post,

      href: `/shaolin/${post.slug}` as Route,
    }));
  const postRows = postsWithDate.slice(0, 4);
  const viewAllHref = "/shaolin" as Route;

  const info = (
    <CardInfoPopover ariaLabel="About the blog">
      <p className="m-0">
        The goal is to write a chronicle every day for at least a year; you
        never know who might show up along the way.
      </p>
      <p className="m-0 mt-2">
        Recent Chronicles shown here: {postRows.length}. If you want to try my
        wu-tang style, let us begin.
      </p>
    </CardInfoPopover>
  );

  return (
    <HomeCard title="Blog Boi" info={info}>
      {postsWithDate.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No posts yet; the dojo is still warming up.
        </p>
      ) : (
        <HomeCardRows>
          {postRows.map((post) => (
            <HomeChronicle key={post.slug} post={post} />
          ))}
          <HomeCardRowLink
            href={viewAllHref}
            className="flex items-center gap-2"
          >
            <span className="underline decoration-current underline-offset-2">
              View All
            </span>
            <div className="ml-auto flex items-center gap-2">
              <HomeCardRowSpinner />
            </div>
          </HomeCardRowLink>
        </HomeCardRows>
      )}
    </HomeCard>
  );
}
