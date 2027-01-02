/** @jest-environment node */
import { NextRequest } from "next/server";
import proxy from "@/proxy";
import { discoverStone } from "@/lib/stone-discovery";
import { withoutStoneReport } from "@/lib/stone-privacy";
import { sanitizeCallback } from "@/lib/auth/sanitizeCallback";
import { isRecentRouteEligible, upsertRecent } from "@/lib/menu.recents";
import { withoutSearchURL } from "@/lib/search/metrics";
import sitemap from "@/app/sitemap";
import { GET } from "@/app/shaolin/feed.xml/route";
import { POST } from "@/app/api/search/recents/route";
jest.mock("server-only", () => ({}));
jest.mock("@/lib/blog", () => ({ getPublishedPosts: () => [] }));
jest.mock("@/lib/scrolls", () => ({
  getScrollsPage: async () => ({ items: [] }),
}));
const code = "abcdef01".repeat(4);
const path = "/s/" + code;
const url = "https://www.tullyelly.com" + path;
test("generic no-store response and redacted shell", () => {
  const response = proxy(new NextRequest(url));
  expect(response.headers.get("referrer-policy")).toBe("no-referrer");
  expect(response.headers.get("cache-control")).toContain("no-store");
  expect(response.headers.get("x-robots-tag")).toContain("noindex");
  expect(response.headers.get("x-middleware-request-x-pathname")).toBe("/s");
});
test("fresh discovery eligibility before counts and projection", () => {
  const gift = {
    code,
    status: "public",
    issued_at: new Date(),
    title: "Canary",
    recipient: "Hidden",
    dedication: "Internal",
  };
  expect(discoverStone(gift, true)).toEqual({ href: url, title: "Canary" });
  expect(discoverStone(gift, false)).toBeNull();
  expect(discoverStone({ ...gift, issued_at: null }, true)).toBeNull();
  for (const status of ["draft", "unlisted", "retired", "other"])
    expect(discoverStone({ ...gift, status }, true)).toBeNull();
});
test("public inventories and recent API do not publish or confirm a gift", async () => {
  const result = await POST(
    new Request("https://example.org", {
      method: "POST",
      body: JSON.stringify([path]),
    }),
  );
  expect(result.status).toBe(400);
  expect(JSON.stringify(await sitemap()) + (await GET().text())).not.toContain(
    code,
  );
});
test.each([
  path,
  "/%73/" + code,
  "/s%2F" + code,
  "/login?next=" + encodeURIComponent(path),
])(
  "suppresses history, auth returns, metrics and error contexts for %s",
  (href) => {
    expect(isRecentRouteEligible(href)).toBe(false);
    expect(upsertRecent([], { href, title: "Canary" })).toEqual([]);
    expect(sanitizeCallback(href)).toBe("/");
    expect(withoutSearchURL({ url: href })).toBeNull();
    expect(withoutStoneReport({ breadcrumbs: [{ from: href }] })).toBeNull();
  },
);
