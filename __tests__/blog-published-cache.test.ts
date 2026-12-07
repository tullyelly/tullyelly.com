/** @jest-environment node */
import { getPublishedPosts } from "@/lib/blog";
import { allPosts, type Post } from "contentlayer/generated";
jest.mock("contentlayer/generated", () => ({ allPosts: [] }));

test("published archive reuses sorting per generated collection and isolates caller mutations", () => {
  const generated = require("contentlayer/generated") as { allPosts: Post[] };
  const post = (slug: string, date: string, draft = false) =>
    ({ slug, date, draft }) as Post;
  generated.allPosts = [
    post("b", "2026-12-06"),
    post("a", "2026-12-06"),
    post("old", "2025-01-01"),
    post("draft", "2027-01-01", true),
  ];
  const filter = jest.spyOn(generated.allPosts, "filter");
  const first = getPublishedPosts();
  expect(first.map((p) => p.slug)).toEqual(["a", "b", "old"]);
  first.reverse();
  first.pop();
  expect(getPublishedPosts().map((p) => p.slug)).toEqual(["a", "b", "old"]);
  expect(filter).toHaveBeenCalledTimes(1);
  generated.allPosts = [
    post("draft", "2027-01-01"),
    post("new", "2026-12-07"),
    post("a", "2026-12-06", true),
  ];
  expect(getPublishedPosts().map((p) => p.slug)).toEqual(["draft", "new"]);
  expect(allPosts).toBe(generated.allPosts);
});
