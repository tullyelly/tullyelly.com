import type { Route } from "next";

import { CardInfoPopover } from "@/components/home/card-info-popover";
import { HomeCardRows } from "@/components/home/home-card-row";
import { HomeCard } from "@/components/home/home-card";
import { HomeChronicle } from "./home-chronicle";
import { getInfinityStonePosts, type RecentBlogPost } from "@/lib/blog";

export async function InfinityStonesCard({
  excludeSlug,
}: { excludeSlug?: string } = {}) {
  const posts: RecentBlogPost[] = await getInfinityStonePosts();
  const postsWithDate = posts
    .filter((post) => post.slug !== excludeSlug)
    .map((post) => ({
      ...post,

      href: `/shaolin/${post.slug}` as Route,
    }));

  const info = (
    <CardInfoPopover ariaLabel="About Infinity Stones">
      <p className="m-0">
        Chronicles marked as Infinity Stones show up here; I set them aside as
        special keeps. This list shows {postsWithDate.length} of my current{" "}
        <i>favorite</i> chronicles for one reason or another.
      </p>
      <p className="m-0 mt-2">
        Click a title to revisit any stone that has been placed. These may
        evolve alongside the multiverse.
      </p>
    </CardInfoPopover>
  );

  return (
    <HomeCard title="Infinity Stones" info={info}>
      {postsWithDate.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No Infinity Stones yet; mark a chronicle to see it here.
        </p>
      ) : (
        <HomeCardRows>
          {postsWithDate.map((post) => (
            <HomeChronicle key={post.slug} post={post} />
          ))}
        </HomeCardRows>
      )}
    </HomeCard>
  );
}
