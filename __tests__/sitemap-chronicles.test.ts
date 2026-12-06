/** @jest-environment node */
import sitemap from "@/app/sitemap";
import { getScrollsPage } from "@/lib/scrolls";
jest.mock("@/lib/scrolls", () => ({
  getScrollsPage: jest
    .fn()
    .mockResolvedValue({ items: [], page: { total: 0 } }),
}));
jest.mock("contentlayer/generated", () => ({
  allPosts: [
    { slug: "published", date: "2026-12-06", draft: false },
    { slug: "hidden", date: "2026-12-07", draft: true },
  ],
}));
test("served sitemap includes archive and published Chronicles, preserving existing entries", async () => {
  const urls = (await sitemap()).map((entry) => entry.url);
  expect(
    urls.filter((url) => url === "https://tullyelly.com/shaolin"),
  ).toHaveLength(1);
  expect(urls).toContain("https://tullyelly.com/shaolin/published");
  expect(urls).not.toContain("https://tullyelly.com/shaolin/hidden");
  expect(urls).toContain("https://tullyelly.com/theabbott/roadwork-rappin");
  expect(getScrollsPage).toHaveBeenCalledTimes(1);
});
