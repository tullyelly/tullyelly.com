/** @jest-environment node */
import { POST } from "@/app/api/search/suggestions/route";
import { searchResults } from "@/lib/search/site-search";
jest.mock("@/lib/search/site-search", () => ({ searchResults: jest.fn() }));
const request = (q: string) =>
  new Request("https://example.org/api/search/suggestions", {
    method: "POST",
    body: JSON.stringify(q),
  });
test("rejects unbounded input before reading and returns only public suggestion fields", async () => {
  for (const q of ["ab", "a".repeat(121)])
    expect((await POST(request(q))).status).toBe(400);
  expect(searchResults).not.toHaveBeenCalled();
  jest.mocked(searchResults).mockResolvedValue({
    partial: false,
    correction: undefined,
    identities: [],
    results: Array.from({ length: 40 }, (_, i) => ({
      type: "chronicle" as const,
      id: String(i),
      href: "/shaolin/" + i,
      title: "Story",
      reason: "Title",
      score: 100,
      description: "private fixture",
      keywords: ["private fixture"],
    })),
  });
  const response = await POST(request("Story"));
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  const payload = await response.json();
  expect(payload.items).toHaveLength(3);
  expect(JSON.stringify(payload)).not.toContain("private fixture");
});

import { POST as recents } from "@/app/api/search/recents/route";
jest.mock("@/lib/blog", () => ({
  getPublishedPosts: () => [
    { url: "/shaolin/story", title: "Published" },
    { url: "/shaolin/draft", draft: true, title: "Secret" },
  ],
}));
test("recent stories require published evidence and exclude drafts and admin links", async () => {
  const lookup = (paths: string[]) =>
    recents(
      new Request("https://example.org/api/search/recents", {
        method: "POST",
        body: JSON.stringify(paths),
      }),
    );
  expect((await lookup(["/mark2/admin"])).status).toBe(400);
  expect(
    await (
      await lookup(["/shaolin/story", "/shaolin/draft", "/shaolin/stale"])
    ).json(),
  ).toEqual([{ href: "/shaolin/story", title: "Published" }]);
});

test("keeps same-name identities distinct and exposes only eligible actions", async () => {
  const base = {
    name: "Shared",
    terms: ["secret"],
    context: "Homie",
    count: 1234,
  };
  jest.mocked(searchResults).mockResolvedValue({
    partial: false,
    correction: undefined,
    results: [],
    identities: [
      { ...base, slug: "one", profile: "/one", archive: "/tags/one" },
      { ...base, slug: "two", archive: "/tags/two" },
    ],
  });
  const { items } = await (await POST(request("Shared"))).json();
  expect(items).toEqual([
    {
      title: "Shared",
      detail: "Homie",
      group: "People and groups",
      href: "/one",
      archive: "/tags/one",
      action: "Profile",
    },
    {
      title: "Shared",
      detail: "Homie",
      group: "People and groups",
      href: "/tags/two",
      action: "Tagged stories",
    },
  ]);
});
