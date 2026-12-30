import { render, screen } from "@testing-library/react";
import { BlogBoiCard } from "@/components/home/blog-boi-card";
import { InfinityStonesCard } from "@/components/home/infinity-stones-card";
const mockPosts = ["i-got-next", "lost", "third", "fourth", "fifth"].map(
  (slug) => ({
    title: slug,
    slug,
    publishedAt: "2026-12-25",
    infinityStone: slug === "lost",
  }),
);
jest.mock("@/lib/blog", () => ({
  getRecentBlogPosts: () => mockPosts,
  getInfinityStonePosts: () => mockPosts.filter((p) => p.infinityStone),
}));
jest.mock("next/navigation", () => ({ useRouter: () => ({}) }));
it.each(["i-got-next", "lost", "third", undefined])(
  "excludes %s before filling recent slots and preserves home",
  async (excludeSlug) => {
    render(
      <>
        {await BlogBoiCard({ excludeSlug })}
        {await InfinityStonesCard({ excludeSlug })}
      </>,
    );
    const links = screen
      .getAllByRole("link")
      .map((a) => a.getAttribute("href"));
    expect(links).toEqual([
      ...mockPosts
        .filter((p) => p.slug !== excludeSlug)
        .slice(0, 4)
        .map((p) => "/shaolin/" + p.slug),
      "/shaolin",
      ...(excludeSlug === "lost" ? [] : ["/shaolin/lost"]),
    ]);
  },
);
